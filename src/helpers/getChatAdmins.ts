import type { AdminInputWithPerm } from "../types/db";
import { bot } from "../bot";
import { formatAdminMany } from "./formatAdmins";
import * as dbAdmin from "../db/admin";
import { formatChatWithUniqueSettings } from "./chatSettings";
import CACHE from "../utils/cache";
import { LRUCache } from "lru-cache";

export async function getChatAdmins(chat_id: bigint): Promise<Set<AdminInputWithPerm>> {
    if (CACHE.chat.admins.has(chat_id)) return getChatAdminsCache(chat_id);

    const fallback = CACHE.chat.adminsFallback.get(chat_id);
    if (fallback) return fallback;

    const admins = await getChatAdminsApi(chat_id);
    if (!admins) {
        // return admins from the DB in case there some problem with Telegram API
        const stored = await getChatAdminsDb(chat_id);
        CACHE.chat.adminsFallback.set(chat_id, stored);
        return stored;
    }

    // if no admins in the cache, then this is a new group or the bot restarted
    // add them to the cache and upsert to the database
    CACHE.chat.admins.set(chat_id, admins);
    // The list is good even if it cannot be saved.
    if (admins.size) await upsertAdminsToDb(admins, chat_id).catch((e) => console.error(e));

    return admins;
}

// Throttle forced refreshes so repeated button presses can't spam getChatAdministrators
const adminsRefreshThrottle = new LRUCache<string, true>({ max: 5000, ttl: 60 * 1000 });

/** Re-fetch admins from the API, at most once per minute per chat. Returns false if throttled or failed. */
export async function refreshChatAdmins(chat_id: bigint): Promise<boolean> {
    const key = chat_id.toString();
    if (adminsRefreshThrottle.has(key)) return false;
    adminsRefreshThrottle.set(key, true);

    const admins = await getChatAdminsApi(chat_id);
    if (!admins) return false;

    CACHE.chat.admins.set(chat_id, admins);
    return true;
}

export function getChatAdminsCache(chat_id: bigint): Set<AdminInputWithPerm> {
    return CACHE.chat.admins.get(chat_id);
}

/** `undefined` means the request failed. A chat without human admins gives an empty set. */
export async function getChatAdminsApi(
    chat_id: bigint,
): Promise<Set<AdminInputWithPerm> | undefined> {
    const admins = await bot.api.getChatAdministrators(Number(chat_id)).catch((e) => undefined);
    return admins && formatAdminMany(admins.filter((admin) => !admin.user.is_bot));
}

export async function getChatAdminsDb(chat_id: bigint): Promise<Set<AdminInputWithPerm>> {
    return new Set(await dbAdmin.getManyWithPerm(chat_id));
}

async function upsertAdminsToDb(admins: Set<AdminInputWithPerm>, chat_id: bigint) {
    const group = await formatChatWithUniqueSettings(await bot.api.getChat(Number(chat_id)));

    const saved = [...admins];
    await Promise.all(saved.map((admin) => dbAdmin.upsertAdminWithGroup(admin, group))).catch(
        (e) => {
            console.log(e);
        },
    );

    // Telegram may have reported a change while the list was being saved. The cached list has it.
    const current = CACHE.chat.admins.has(chat_id) ? CACHE.chat.admins.get(chat_id) : admins;
    const byId = new Map([...current].map((admin) => [admin.id, admin]));
    for (const admin of saved) {
        const now = byId.get(admin.id);
        if (!now) await dbAdmin.remove(admin.id, chat_id);
        else if (now !== admin) await dbAdmin.upsertAdminWithGroup(now, group);
    }
}

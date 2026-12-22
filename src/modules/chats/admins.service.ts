import type { Api } from "grammy";
import type { AdminInput, GroupInput, IChatAdmins } from "./db.types";
import { formatAdminMany } from "./formatAdmins";
import * as dbAdmin from "./admin";
import CACHE from "./cache";
import { chatSettings } from "./chatSettingsHooks";
import { logger } from "../../core/logger";
import { LRUCache } from "lru-cache";

// Throttle forced refreshes so repeated button presses can't spam getChatAdministrators
const adminsRefreshThrottle = new LRUCache<string, true>({ max: 5000, ttl: 60 * 1000 });

/**
 * The admin list of a chat, from the cache, Telegram or the database. Saving a list needs the chat as it is
 * stored, settings included, and that in turn needs the list: `describeChat` is passed in to break the circle.
 */
function createChatAdmins(describeChat: (api: Api, chat_id: bigint) => Promise<GroupInput>) {
    async function getChatAdmins(api: Api, chat_id: bigint): Promise<IChatAdmins> {
        if (CACHE.chat.admins.has(chat_id)) return getChatAdminsCache(chat_id);

        const fallback = CACHE.chat.adminsFallback.get(chat_id);
        if (fallback) return fallback;

        const admins = await getChatAdminsApi(api, chat_id);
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
        if (admins.size) await upsertAdminsToDb(api, admins, chat_id).catch((e) => logger.error(e));

        return admins;
    }

    async function getChatOwner(api: Api, chat_id: bigint): Promise<AdminInput | undefined> {
        for (const admin of (await getChatAdmins(api, chat_id)).values()) {
            if (admin.status === "creator") return admin;
        }
        return undefined;
    }

    async function upsertAdminsToDb(api: Api, admins: IChatAdmins, chat_id: bigint) {
        const group = await describeChat(api, chat_id);

        const saved = [...admins.values()];
        await Promise.all(saved.map((admin) => dbAdmin.upsertAdminWithGroup(admin, group))).catch(
            (e) => {
                logger.error(e);
            },
        );

        // Telegram may have reported a change while the list was being saved. The cached list has it.
        const current = CACHE.chat.admins.has(chat_id) ? CACHE.chat.admins.get(chat_id) : admins;
        for (const admin of saved) {
            const now = current.get(Number(admin.id));
            if (!now) await dbAdmin.remove(admin.id, chat_id);
            else if (now !== admin) await dbAdmin.upsertAdminWithGroup(now, group);
        }
    }

    return { getChatAdmins, getChatOwner };
}

export const { getChatAdmins, getChatOwner } = createChatAdmins((api, chat_id) =>
    chatSettings.describeChat(api, chat_id),
);

/** Re-fetch admins from the API, at most once per minute per chat. Returns false if throttled or failed. */
export async function refreshChatAdmins(api: Api, chat_id: bigint): Promise<boolean> {
    const key = chat_id.toString();
    if (adminsRefreshThrottle.has(key)) return false;
    adminsRefreshThrottle.set(key, true);

    const admins = await getChatAdminsApi(api, chat_id);
    if (!admins) return false;

    CACHE.chat.admins.set(chat_id, admins);
    return true;
}

export function getChatAdminsCache(chat_id: bigint): IChatAdmins {
    return CACHE.chat.admins.get(chat_id);
}

/** `undefined` means the request failed. A chat without human admins gives an empty map. */
export async function getChatAdminsApi(
    api: Api,
    chat_id: bigint,
): Promise<IChatAdmins | undefined> {
    const admins = await api.getChatAdministrators(Number(chat_id)).catch((e) => undefined);
    return admins && formatAdminMany(admins.filter((admin) => !admin.user.is_bot));
}

export async function getChatAdminsDb(chat_id: bigint): Promise<IChatAdmins> {
    const admins = await dbAdmin.getManyWithPerm(chat_id);
    return new Map(admins.map((admin) => [Number(admin.id), admin]));
}

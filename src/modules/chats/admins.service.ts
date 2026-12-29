import type { Api } from "grammy";
import type { ChatMemberUpdated } from "grammy/types";
import type { IGroupInput, IAdminRecord, IChatAdmins } from "./chats.types";
import { isAdminMember, toAdminMap, toAdminRecord } from "./admin-record";
import * as dbAdmin from "./admins.repository";
import CACHE from "./cache";
import { chatSettings } from "./chat-settings-hooks";
import { logger } from "../../core/logger";
import { LRUCache } from "lru-cache";
import { shareRunning } from "../../core/cache";

// Throttle forced refreshes so repeated button presses can't spam getChatAdministrators
const adminsRefreshThrottle = new LRUCache<string, true>({ max: 5000, ttl: 60 * 1000 });

/**
 * The admin list of a chat, from the cache, Telegram or the database. Saving a list needs the chat as it is
 * stored, settings included, and that in turn needs the list: `describeChat` is passed in to break the circle.
 */
function createChatAdmins(describeChat: (api: Api, chat_id: bigint) => Promise<IGroupInput>) {
    // Messages that arrive together share one load.
    const sharedLoad = shareRunning<bigint, IChatAdmins>();

    async function getChatAdmins(api: Api, chat_id: bigint): Promise<IChatAdmins> {
        return (
            CACHE.chat.admins.find(chat_id) ?? sharedLoad(chat_id, () => loadAdmins(api, chat_id))
        );
    }

    async function loadAdmins(api: Api, chat_id: bigint): Promise<IChatAdmins> {
        const fallback = CACHE.chat.adminsFallback.get(chat_id);
        if (fallback) return fallback;

        const admins = await getChatAdminsApi(api, chat_id);
        if (!admins) {
            // Telegram did not give the list: take the stored one.
            const stored = await getChatAdminsDb(chat_id);
            CACHE.chat.adminsFallback.set(chat_id, stored);
            return stored;
        }

        // Nothing was cached: a new group, or the bot restarted.
        CACHE.chat.admins.set(chat_id, admins);
        // The list is good even if it cannot be saved.
        if (admins.size) await upsertAdminsToDb(api, admins, chat_id).catch((e) => logger.error(e));

        return admins;
    }

    async function getChatOwner(api: Api, chat_id: bigint): Promise<IAdminRecord | undefined> {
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

    return { getChatAdmins, getChatOwner, upsertAdminsToDb };
}

const chatAdmins = createChatAdmins((api, chat_id) => chatSettings.describeChat(api, chat_id));
export const { getChatAdmins, getChatOwner } = chatAdmins;

/**
 * Re-fetch admins from the API, at most once per minute per chat. Returns false if throttled or failed.
 * `untilStored` waits for the database too, which the settings menu asks. A pressed button should not wait for it.
 */
export async function refreshChatAdmins(
    api: Api,
    chat_id: bigint,
    untilStored = false,
): Promise<boolean> {
    const key = chat_id.toString();
    if (adminsRefreshThrottle.has(key)) return false;
    adminsRefreshThrottle.set(key, true);

    const admins = await getChatAdminsApi(api, chat_id);
    if (!admins) return false;

    CACHE.chat.admins.set(chat_id, admins);
    const stored = chatAdmins
        .upsertAdminsToDb(api, admins, chat_id)
        .then(() => removeFormerAdmins(chat_id))
        .catch((e) => logger.error(e));
    if (untilStored) await stored;
    return true;
}

/** Removes the stored admins who are not on the list Telegram gave. */
async function removeFormerAdmins(chat_id: bigint) {
    const stored = await dbAdmin.getManyWithPerm(chat_id);
    // Without a list from Telegram there is nothing to compare with.
    if (!CACHE.chat.admins.has(chat_id)) return;
    const current = CACHE.chat.admins.get(chat_id);
    for (const { id } of stored) {
        if (!current.has(Number(id))) await dbAdmin.remove(id, chat_id);
    }
}

export function getChatAdminsCache(chat_id: bigint): IChatAdmins {
    return CACHE.chat.admins.get(chat_id);
}

/** `undefined` means the request failed. A chat without human admins gives an empty map. */
export async function getChatAdminsApi(
    api: Api,
    chat_id: bigint,
): Promise<IChatAdmins | undefined> {
    const admins = await api.getChatAdministrators(Number(chat_id)).catch(() => undefined);
    return admins && toAdminMap(admins.filter((admin) => !admin.user.is_bot));
}

async function getChatAdminsDb(chat_id: bigint): Promise<IChatAdmins> {
    const admins = await dbAdmin.getManyWithPerm(chat_id);
    return new Map(admins.map((admin) => [Number(admin.id), admin]));
}

/** Applies the change to the cached list and the database. The given list stays as it is. */
export async function updateAdmins(
    api: Api,
    current: IChatAdmins,
    chat_id: bigint,
    chatMember: ChatMemberUpdated,
): Promise<IChatAdmins> {
    const newAdmin = chatMember.new_chat_member;
    const oldAdmin = chatMember.old_chat_member;

    // Do nothing if creator leave
    if (oldAdmin.status === "creator" && newAdmin.status === "left") {
        return current;
    }

    // Bots are left out of the admin list everywhere else, so a promoted one is not added or stored.
    if (newAdmin.status === "administrator" && newAdmin.user.is_bot) {
        CACHE.chat.admins.set(chat_id, current);
        return current;
    }

    const admins = new Map(current);

    // Upsert the creator or an administrator if they join / are updated
    if (isAdminMember(newAdmin)) {
        await upsertAdmin(api, toAdminRecord(newAdmin), admins, chat_id);
        return admins;
    }

    // Remove permissions if no longer admin
    await removeAdmin(oldAdmin.user.id, admins, chat_id);

    return admins;
}

async function upsertAdmin(
    api: Api,
    new_admin: IAdminRecord,
    admins: Map<number, IAdminRecord>,
    chat_id: bigint,
) {
    // Deleted first, so that an updated admin moves to the end of the list.
    admins.delete(Number(new_admin.id));
    admins.set(Number(new_admin.id), new_admin);
    CACHE.chat.admins.set(chat_id, admins);
    const group = await chatSettings.describeChat(api, chat_id);
    await dbAdmin.upsertAdminWithGroup(new_admin, group);
}

// The database is cleared even if the list lacks the admin: a list loaded after the demotion never has them.
async function removeAdmin(admin_id: number, admins: Map<number, IAdminRecord>, chat_id: bigint) {
    if (admins.delete(admin_id)) CACHE.chat.admins.set(chat_id, admins);
    await dbAdmin.remove(BigInt(admin_id), chat_id);
}

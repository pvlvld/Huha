import type { IGroupAdministratorPermissions, IChatAdmins } from "./chats.types";
import { TtlCache } from "../../core/cache";
import { chatSettings } from "./chat-settings-hooks";

const admins = new TtlCache<IChatAdmins>(6 * 60 * 60);
const adminsFallback = new TtlCache<IChatAdmins>(60);
const memberCount = new TtlCache<number>();
const linkedChannel = new TtlCache<number>(6 * 60 * 60);
const botPermissions = new TtlCache<Readonly<Partial<IGroupAdministratorPermissions>>>(180);

const NO_ADMINS: IChatAdmins = new Map();

function freezeAdmins(list: IChatAdmins) {
    for (const admin of list.values()) Object.freeze(admin);
    return list;
}

const chat = {
    admins: {
        set: (chat_id: number | bigint, list: IChatAdmins) =>
            admins.set(chat_id, freezeAdmins(list)),
        get: (chat_id: number | bigint) => admins.get(chat_id) ?? NO_ADMINS,
        /** `undefined` when the list is not known, in one read. */
        find: (chat_id: number | bigint) => admins.get(chat_id),
        /** An empty list is a real answer from Telegram, so `get` alone cannot tell whether the list is known. */
        has: (chat_id: number | bigint) => admins.get(chat_id) !== undefined,
        del: (chat_id: number | bigint) => {
            admins.delete(chat_id);
            adminsFallback.delete(chat_id);
        },
    },

    /** Stands in for the list for a minute after Telegram failed to give it. */
    adminsFallback: {
        set: (chat_id: number | bigint, list: IChatAdmins) =>
            adminsFallback.set(chat_id, freezeAdmins(list)),
        get: (chat_id: number | bigint) => adminsFallback.get(chat_id),
    },

    memberCount,
    linkedChannel,
};

const bot = {
    permissions: {
        set: (chat_id: number | bigint, permissions: Partial<IGroupAdministratorPermissions>) =>
            botPermissions.set(chat_id, Object.freeze(permissions)),
        get: (chat_id: number | bigint) => botPermissions.get(chat_id),
    },
};

/** Drops everything cached about a chat, its settings included. */
export function forgetChat(chat_id: number | bigint) {
    chat.admins.del(chat_id);
    linkedChannel.delete(chat_id);
    memberCount.delete(chat_id);
    botPermissions.delete(chat_id);
    chatSettings.forgetChat(chat_id);
}

export function clearChatsCache() {
    for (const cache of [admins, adminsFallback, memberCount, linkedChannel, botPermissions])
        cache.clear();
}

const CACHE = { chat, bot };

export default CACHE;

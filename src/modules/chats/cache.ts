import type { IGroupAdministratorPermissions, IChatAdmins } from "./chats.types";
import { TtlCache } from "../../core/cache";
import { chatSettings } from "./chat-settings-hooks";

/** Chat titles by chat id. */
export type IAdminGroups = Readonly<Record<number, string>>;

const admins = new TtlCache<IChatAdmins>(6 * 60 * 60);
const adminsFallback = new TtlCache<IChatAdmins>(60);
const memberCount = new TtlCache<number>();
const linkedChannel = new TtlCache<number>(6 * 60 * 60);
const adminChats = new TtlCache<IAdminGroups>(120);
const botPermissions = new TtlCache<Readonly<Partial<IGroupAdministratorPermissions>>>(180);

const NO_ADMINS: IChatAdmins = new Map();
const NO_GROUPS: IAdminGroups = Object.freeze({});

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

const admin = {
    chats: {
        set: (admin_id: number | bigint, groups: IAdminGroups) =>
            adminChats.set(admin_id, Object.freeze(groups)),
        get: (admin_id: number | bigint) => adminChats.get(admin_id) ?? NO_GROUPS,
        del: (admin_id: number | bigint) => adminChats.delete(admin_id),
    },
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
    for (const admin of chat.admins.get(chat_id).values()) adminChats.delete(admin.id);
    chat.admins.del(chat_id);
    linkedChannel.delete(chat_id);
    memberCount.delete(chat_id);
    botPermissions.delete(chat_id);
    chatSettings.forgetChat(chat_id);
}

export function clearChatsCache() {
    for (const cache of [
        admins,
        adminsFallback,
        memberCount,
        linkedChannel,
        adminChats,
        botPermissions,
    ])
        cache.clear();
}

/** The chats a user administrates, as last looked up. */
export const adminChatsCache = admin.chats;

const CACHE = { chat, admin, bot };

export default CACHE;

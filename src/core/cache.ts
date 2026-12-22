import { LRUCache } from "lru-cache";
import type { IChatAdmins } from "../modules/chats/db.types";
import type { GroupAdministratorPermissions } from "../modules/chats/chatAdmin.types";
import type { ChatSettings } from "../modules/chat-settings/settings.types";

/**
 * Values are shared, never copied: nobody may change what they get or give. Lifetimes are in seconds,
 * 0 keeps a value until it is deleted.
 */
class TtlCache<V> {
    private items = new Map<number, { value: V; expires: number }>();

    constructor(private ttl = 0) {
        // Entries also expire on read. This only frees the ones nobody asks for again.
        setInterval(() => {
            for (const key of this.items.keys()) this.get(key);
        }, 600_000).unref();
    }

    get(key: number | bigint): V | undefined {
        const id = Number(key);
        const item = this.items.get(id);
        if (item && item.expires && item.expires <= Date.now()) {
            this.items.delete(id);
            return undefined;
        }
        return item?.value;
    }

    set(key: number | bigint, value: V, ttl = this.ttl) {
        this.items.set(Number(key), { value, expires: ttl && Date.now() + ttl * 1000 });
    }

    delete(key: number | bigint) {
        this.items.delete(Number(key));
    }

    clear() {
        this.items.clear();
    }
}

/**chat_id: chat_title*/
export type IAdminGroups = Readonly<Record<number, string>>;

const settings = new TtlCache<ChatSettings>();
const admins = new TtlCache<IChatAdmins>(6 * 60 * 60);
const adminsFallback = new TtlCache<IChatAdmins>(60);
const memberCount = new TtlCache<number>();
const linkedChannel = new TtlCache<number>();
const sendMessageLimit = new TtlCache<boolean>();
const adminChats = new TtlCache<IAdminGroups>(120);
const botPermissions = new TtlCache<Readonly<Partial<GroupAdministratorPermissions>>>(180);

const NO_ADMINS: IChatAdmins = new Map();
const NO_GROUPS: IAdminGroups = Object.freeze({});

function freezeAdmins(list: IChatAdmins) {
    for (const admin of list.values()) Object.freeze(admin);
    return list;
}

const chat = {
    /** The resolved settings of a chat, frozen. */
    settings,

    admins: {
        set: (chat_id: number | bigint, list: IChatAdmins) =>
            admins.set(chat_id, freezeAdmins(list)),
        get: (chat_id: number | bigint) => admins.get(chat_id) ?? NO_ADMINS,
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

    sendMessageLimit: {
        set: (chat_id: number | bigint, ttl_seconds: number) =>
            sendMessageLimit.set(chat_id, true, ttl_seconds),
        get: (chat_id: number | bigint) => sendMessageLimit.get(chat_id) ?? false,
    },

    del_chat: (chat_id: number | bigint) => {
        for (const admin of chat.admins.get(chat_id).values()) adminChats.delete(admin.id);
        chat.admins.del(chat_id);
        linkedChannel.delete(chat_id);
        memberCount.delete(chat_id);
        settings.delete(chat_id);
    },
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
        set: (chat_id: number | bigint, permissions: Partial<GroupAdministratorPermissions>) =>
            botPermissions.set(chat_id, Object.freeze(permissions)),
        get: (chat_id: number | bigint) => botPermissions.get(chat_id),
    },
};

const cas = new LRUCache<number, boolean>({
    max: 10000,
});

/** Forgets everything but the CAS answers. */
function clear() {
    for (const cache of [
        settings,
        admins,
        adminsFallback,
        memberCount,
        linkedChannel,
        sendMessageLimit,
        adminChats,
        botPermissions,
    ])
        cache.clear();
}

const CACHE = { chat, admin, bot, cas, clear };

export default CACHE;

import { LRUCache } from "lru-cache";
import type { GroupAdministratorPermissions } from "../types/chatAdmin";
import type { AdminInputWithPerm } from "../types/db";
import type { ChatSettings } from "../types/settings";
import NodeCache from "node-cache";

/**chat_id: chat_title*/
type AdminGroups = {
    [id: number]: string;
};

const MyCache = new NodeCache({
    stdTTL: 300,
    checkperiod: 10,
});

const chat = {
    settings: {
        set: (
            chat_id: bigint | number,
            settings: Partial<ChatSettings> | "default",
            ttl_seconds = 0,
        ) => {
            return MyCache.set(getCacheKey.settings(BigInt(chat_id)), settings, ttl_seconds);
        },
        get: (chat_id: bigint | number): Partial<ChatSettings> | "default" | undefined => {
            return MyCache.get(getCacheKey.settings(BigInt(chat_id)));
        },
        del: (chat_id: bigint | number) => {
            MyCache.del(getCacheKey.settings(BigInt(chat_id)));
        },
    },

    admins: {
        set: (chat_id: bigint | number, admins: Set<AdminInputWithPerm>) => {
            return MyCache.set(getCacheKey.admins(BigInt(chat_id)), admins, 6 * 60 * 60);
        },
        get: (chat_id: bigint | number): Set<AdminInputWithPerm> => {
            return MyCache.get(getCacheKey.admins(BigInt(chat_id))) ?? new Set([]);
        },
        /** An empty list is a real answer from Telegram, so `get` alone cannot tell whether the list is known. */
        has: (chat_id: bigint | number): boolean => {
            return MyCache.has(getCacheKey.admins(BigInt(chat_id)));
        },
        del: (chat_id: bigint | number) => {
            MyCache.del([
                getCacheKey.admins(BigInt(chat_id)),
                getCacheKey.adminsFallback(BigInt(chat_id)),
            ]);
        },
    },

    /** Stands in for the list for a minute after Telegram failed to give it. */
    adminsFallback: {
        set: (chat_id: bigint | number, admins: Set<AdminInputWithPerm>) => {
            return MyCache.set(getCacheKey.adminsFallback(BigInt(chat_id)), admins, 60);
        },
        get: (chat_id: bigint | number): Set<AdminInputWithPerm> | undefined => {
            return MyCache.get(getCacheKey.adminsFallback(BigInt(chat_id)));
        },
    },

    memberCount: {
        set: (chat_id: number | bigint, members_count: number, ttl_seconds: number) => {
            return MyCache.set(
                getCacheKey.chatMembersCount(BigInt(chat_id)),
                members_count,
                ttl_seconds,
            );
        },
        get: (chat_id: number | bigint): number | undefined => {
            return MyCache.get(getCacheKey.chatMembersCount(BigInt(chat_id))) ?? undefined;
        },
        del: (chat_id: number | bigint) => {
            return MyCache.del(getCacheKey.chatMembersCount(BigInt(chat_id)));
        },
    },

    linkedChannel: {
        set: (chat_id: bigint | number, linkedChannel: number, ttl_seconds = 0) => {
            return MyCache.set(
                getCacheKey.linkedChannel(BigInt(chat_id)),
                linkedChannel,
                ttl_seconds,
            );
        },
        get: (chat_id: bigint | number): number | undefined => {
            return MyCache.get(getCacheKey.linkedChannel(BigInt(chat_id)));
        },
        del: (chat_id: bigint | number) => {
            return MyCache.del(getCacheKey.linkedChannel(BigInt(chat_id)));
        },
    },

    sendMessageLimit: {
        set: (chat_id: bigint | number, ttl_seconds: number) => {
            return MyCache.set(getCacheKey.sendMessageLimit(BigInt(chat_id)), true, ttl_seconds);
        },
        get: (chat_id: bigint | number): boolean => {
            return MyCache.get(getCacheKey.sendMessageLimit(BigInt(chat_id))) ?? false;
        },
    },

    del_chat: (chat_id: bigint | number) => {
        CACHE.chat.admins.get(chat_id).forEach((admin) => CACHE.admin.chats.del(admin.id));
        CACHE.chat.admins.del(chat_id);
        CACHE.chat.linkedChannel.del(chat_id);
        CACHE.chat.memberCount.del(chat_id);
        CACHE.chat.settings.del(chat_id);
    },
};

const admin = {
    chats: {
        set: (admin_id: bigint | number, _chats: AdminGroups) => {
            return MyCache.set(getCacheKey.adminChats(BigInt(admin_id)), _chats, 120);
        },
        get: (admin_id: bigint | number): AdminGroups => {
            return MyCache.get(getCacheKey.adminChats(BigInt(admin_id))) ?? {};
        },
        del: (admin_id: bigint | number) => {
            return MyCache.del(getCacheKey.adminChats(BigInt(admin_id)));
        },
    },
};

const bot = {
    permissions: {
        set: (chat_id: bigint | number, permissions: Partial<GroupAdministratorPermissions>) => {
            return MyCache.set(getCacheKey.botPermissions(BigInt(chat_id)), permissions, 180);
        },
        get: (chat_id: bigint | number): GroupAdministratorPermissions | undefined => {
            return MyCache.get(getCacheKey.botPermissions(BigInt(chat_id)));
        },
    },
};

const cas = new LRUCache<number, boolean>({
    max: 10000,
});

const CACHE = {
    chat,
    admin,
    bot,
    /**TTL: 300s | 5m*/
    raw_cache: MyCache,
    cas,
};

const getCacheKey = {
    settings: (chat_id: bigint) => `${chat_id}_settings`,
    admins: (chat_id: bigint) => `${chat_id}_admins`,
    adminsFallback: (chat_id: bigint) => `${chat_id}_admins_fallback`,
    adminChats: (admin_id: bigint) => `${admin_id}_chats`,
    chatMembersCount: (chat_id: bigint) => `${chat_id}_mc`,
    botPermissions: (chat_id: bigint) => `${chat_id}_bot_perm`,
    linkedChannel: (chat_id: bigint) => `${chat_id}_linkedChannel`,
    sendMessageLimit: (chat_id: bigint) => `${chat_id}_sendMessageLimit`,
};

export default CACHE;

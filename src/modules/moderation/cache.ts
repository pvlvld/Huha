import { LRUCache } from "lru-cache";
import { TtlCache } from "../../core/cache";

const sendMessageLimit = new TtlCache<boolean>();

const chat = {
    sendMessageLimit: {
        set: (chat_id: number | bigint, ttl_seconds: number) =>
            sendMessageLimit.set(chat_id, true, ttl_seconds),
        get: (chat_id: number | bigint) => sendMessageLimit.get(chat_id) ?? false,
    },
};

const cas = new LRUCache<number, boolean>({
    max: 10000,
});

/** Forgets everything but the CAS answers. */
export function clearModerationCache() {
    sendMessageLimit.clear();
}

const CACHE = { chat, cas };

export default CACHE;

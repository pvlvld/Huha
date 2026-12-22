import type { Api } from "grammy";
import { reportError } from "../../core/errors";
import CACHE from "./cache";

export async function getLinkedChannel(api: Api, chat_id: bigint): Promise<number | undefined> {
    // 0 stands for "none", so that it is not asked for again either.
    const cached = CACHE.chat.linkedChannel.get(chat_id);
    if (cached !== undefined) return cached || undefined;

    const chat_info = await api
        .getChat(Number(chat_id))
        .catch((err) => reportError(api, err, undefined, getLinkedChannel.name));
    if (!chat_info) {
        // A failed lookup says nothing about the channel. Try again in a minute, not on every message.
        CACHE.chat.linkedChannel.set(chat_id, 0, 60);
        return undefined;
    }

    const linkedChannel = "linked_chat_id" in chat_info ? chat_info.linked_chat_id : undefined;
    CACHE.chat.linkedChannel.set(chat_id, linkedChannel ?? 0);
    return linkedChannel;
}

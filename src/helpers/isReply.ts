import type { Message } from "@grammyjs/types";

export function isReply(message: Message) {
    return !!message.reply_to_message?.message_id;
}

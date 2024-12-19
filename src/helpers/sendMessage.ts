import type { Chat } from "@grammyjs/types";
import { bot } from "../bot";
import { errorHandler } from "../handlers/errorHandler";
import { prepareStringForMarkdown } from "./prepareStringForMarkdown";
import CACHE from "../utils/cache";

export async function sendMessage(
    message_id: number,
    chat: Chat,
    text: string,
    selfDestruct: boolean,
    ttl: number,
    moderation_buttons = false
) {
    try {
        if (CACHE.chat.sendMessageLimit.get(BigInt(chat.id))) return;

        // let reply = await bot.api.sendMessage(chat.id, prepareStringForMarkdown(text), {
        let reply = await bot.api.sendMessage(chat.id, text, {
            reply_to_message_id: message_id,
            link_preview_options: { is_disabled: true },
            parse_mode: "Markdown",
        });

        if (selfDestruct) {
            setTimeout(() => {
                bot.api.deleteMessage(chat.id, reply.message_id).catch((error) => {
                    console.error("Cannot self destruct the message. Error:", error);
                });
                //@ts-expect-error
                reply = null;
            }, ttl * 1000);
        }
        return reply;
    } catch (error: any) {
        errorHandler(error, chat, sendMessage.name);
        if (error.error_code == 429) {
            CACHE.chat.sendMessageLimit.set(BigInt(chat.id), 120);
        }
        return;
    }
}

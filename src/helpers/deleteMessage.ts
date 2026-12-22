import { bot } from "../bot";
import { errorHandler } from "../handlers/errorHandler";
import { updateChatSettingsParam } from "./chatSettings";

export async function deleteMessage(chat_id: bigint, message_id: number) {
    bot.api.deleteMessage(Number(chat_id), message_id).catch((err) => {
        if (err.description === "Bad Request: message can't be deleted") {
            updateChatSettingsParam(chat_id, { ru_remove: false }).catch((e) => console.error(e));
            return;
        }
        errorHandler(err, undefined, deleteMessage.name);
    });
}

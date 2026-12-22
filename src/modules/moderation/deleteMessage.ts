import type { Api } from "grammy";
import { reportError } from "../../core/errors";
import { logger } from "../../core/logger";
import { updateChatSettingsParam } from "../chat-settings/chatSettings";

export async function deleteMessage(api: Api, chat_id: bigint, message_id: number) {
    api.deleteMessage(Number(chat_id), message_id).catch((err) => {
        if (err.description === "Bad Request: message can't be deleted") {
            updateChatSettingsParam(api, chat_id, { ru_remove: false }).catch((e) =>
                logger.error(e),
            );
            return;
        }
        reportError(api, err, undefined, deleteMessage.name);
    });
}

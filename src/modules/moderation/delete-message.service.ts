import type { Api } from "grammy";
import { reportError } from "../../core/errors";

/** `onRefused` runs when the bot may not delete the message. */
export async function deleteMessage(
    api: Api,
    chat_id: bigint,
    message_id: number,
    onRefused?: () => void,
) {
    api.deleteMessage(Number(chat_id), message_id).catch((err) => {
        if (err.description === "Bad Request: message can't be deleted") {
            onRefused?.();
            return;
        }
        reportError(api, err, undefined, deleteMessage.name);
    });
}

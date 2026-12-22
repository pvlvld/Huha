import type { MyGroupContext } from "../../core/context";
import { reportError } from "../../core/errors";
import { logger } from "../../core/logger";
import { isReply } from "../../core/isReply";
import config from "../../config";
/**
 * If message_id is not specified, the message that was answered by the command will be deleted.
 */
export async function deleteMessage(ctx: MyGroupContext, message_id?: number) {
    if (!ctx.msg || !ctx.chat || ctx.from?.id !== config.DADDY) return;

    ctx.deleteMessage().catch((err) => reportError(ctx.api, err, ctx.chat, deleteMessage.name));

    if (!isReply(ctx.msg)) return;
    if (!ctx.msg?.chat.id || !ctx.msg?.reply_to_message?.message_id) return;
    ctx.api
        .deleteMessage(ctx.msg.chat.id, message_id || ctx.msg.reply_to_message.message_id)
        .catch((e) => {
            logger.error(e);
        });
}

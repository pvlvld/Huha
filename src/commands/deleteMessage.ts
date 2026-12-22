import type { MyGroupContext } from "../types/context";
import { errorHandler } from "../handlers/errorHandler";
import { isReply } from "../helpers/isReply";
import { DADDY } from "../consts/const";
/**
 * If message_id is not specified, the message that was answered by the command will be deleted.
 */
export async function deleteMessage(ctx: MyGroupContext, message_id?: number) {
    if (!ctx.msg || !ctx.chat || ctx.from?.id !== DADDY) return;

    ctx.deleteMessage().catch((err) => errorHandler(err, ctx.chat, deleteMessage.name));

    if (!isReply(ctx.msg)) return;
    if (!ctx.msg?.chat.id || !ctx.msg?.reply_to_message?.message_id) return;
    ctx.api
        .deleteMessage(ctx.msg.chat.id, message_id || ctx.msg.reply_to_message.message_id)
        .catch((e) => {
            console.error(e);
        });
}

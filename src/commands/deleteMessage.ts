import { Context } from 'grammy';
import { errorHandler } from '../handlers/errorHandler';
import { isAdmin } from '../helpers/isAdmin';
import { isReply } from '../helpers/isReply';
/**
 * If message_id is not specified, the message that was answered by the command will be deleted.
 */
export async function deleteMessage(ctx: Context, message_id?: number) {
  ctx.deleteMessage().catch((err) => errorHandler(err, ctx));

  if (!(await isAdmin(ctx))) return;
  if (!isReply(ctx)) return;
  if (!ctx.msg?.chat.id || !ctx.msg?.reply_to_message?.message_id) return;
  ctx.api
    .deleteMessage(
      ctx.msg.chat.id,
      message_id || ctx.msg.reply_to_message.message_id
    )
    .catch((err) => errorHandler(err, ctx));
}

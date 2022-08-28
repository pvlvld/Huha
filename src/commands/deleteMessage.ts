import { Context } from 'grammy';
import { isAdmin } from '../helpers/isAdmin';
import { isReply } from '../helpers/isReply';

export async function deleteMessage(ctx: Context) {
  ctx.deleteMessage();

  if (!(await isAdmin(ctx))) return;
  if (!isReply(ctx)) return;
  if (!ctx.msg?.chat.id || !ctx.msg?.reply_to_message?.message_id) return;

  ctx.api.deleteMessage(ctx.msg.chat.id, ctx.msg.reply_to_message.message_id);
}

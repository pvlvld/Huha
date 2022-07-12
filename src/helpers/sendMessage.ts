import { Context } from 'grammy';
import { deleteMessage } from './deleteMessage';
import Cache from './cache';
import { createCipheriv } from 'crypto';

export async function sendMessage(
  ctx: Context,
  text: string,
  selfDestruct: boolean = true
) {
  try {
    if (!ctx.message || !ctx.chat) return;
    if (Cache.has(`${ctx.chat?.id}_sendMessageLimit`)) return;
    const reply = await ctx.reply(text, {
      reply_to_message_id: ctx.message.message_id,
    });

    if (selfDestruct === true && reply.chat) {
      setTimeout(deleteMessage, 30000, reply.chat.id, reply.message_id);
    }
    return reply;
  } catch (error: any) {
    console.error(error.error_code);
    if (error.error_code == 429) {
      Cache.set(`${ctx.chat?.id}_sendMessageLimit`, true, 10);
    }
    return;
  }
}

import { Context } from 'grammy';
import { deleteMessage } from './deleteMessage';

export async function sendMessage(
  ctx: Context,
  text: string,
  selfDestruct: boolean = true
) {
  try {
    if (!ctx.message || !ctx.chat) return;
    const reply = ctx
      .reply(text, {
        reply_to_message_id: ctx.message.message_id,
      })
      .catch(() => {
        console.error('The target message has already been deleted.');
      });
    reply.then((r: any) => {
      if (selfDestruct === true && r.chat !== undefined) {
        setTimeout(deleteMessage, 30000, r.chat.id, r.message_id);
      }
    });
    return reply;
  } catch (error) {
    console.error(error);
  }
}

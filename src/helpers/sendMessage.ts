import { Context } from 'telegraf';
import { deleteMessage } from './deleteMessage';

export async function sendMessage(
  ctx: Context,
  text: any,
  selfDestruct: boolean = true
) {
  try {
    if (ctx.message !== undefined && ctx.chat !== undefined) {
      const message = await ctx.reply(text, {
        reply_to_message_id: ctx.message.message_id,
      });
      try {
        if (selfDestruct === true) {
          setTimeout(deleteMessage, 30000, message.chat.id, message.message_id);
        }
      } catch (error) {
        console.log(error);
      }
    }
  } catch (error) {
    console.log(error);
  }
}

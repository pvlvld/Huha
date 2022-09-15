import { Context } from 'grammy';
import { DEFAULT_TTL } from '../consts/const';
import { errorHandler } from '../handlers/errorHandler';
import Cache from '../utils/cache';
import { prepareStringForMarkdown } from './prepareStringForMarkdown';

export async function sendMessage(
  ctx: Context,
  text: string,
  selfDestruct: boolean = true
) {
  try {
    if (!ctx.message || !ctx.chat) return;
    if (Cache.has(`${ctx.chat?.id}_sendMessageLimit`)) return;
    text = prepareStringForMarkdown(text);
    const reply = await ctx
      .reply(text, {
        reply_to_message_id: ctx.message.message_id,
        parse_mode: 'Markdown',
      })
      .catch((err) => errorHandler(err, ctx.chat, sendMessage.name));
    if (!reply) return;
    if (selfDestruct === true && !!reply.chat) {
      setTimeout(() => {
        ctx.api
          .deleteMessage(reply.chat.id, reply.message_id)
          .catch((err) => errorHandler(err, ctx.chat, sendMessage.name));
      }, DEFAULT_TTL);
    }
    return reply;
  } catch (error: any) {
    console.error(error);
    if (error.error_code == 429) {
      Cache.set(`${ctx.chat?.id}_sendMessageLimit`, true, 120);
    }
    return;
  }
}

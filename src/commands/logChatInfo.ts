import { Context } from 'grammy';
import { errorHandler } from '../handlers/errorHandler';

export function logChatInfo(ctx: Context) {
  ctx
    .deleteMessage()
    .catch((err) => errorHandler(err, ctx.chat, logChatInfo.name));
  console.log(ctx.chat);
}

import { Context } from 'grammy';

export function logChatInfo(ctx: Context) {
  ctx.deleteMessage();
  console.log(ctx.chat);
}

import { Context } from 'grammy';

export function logChatInfo(ctx: Context) {
  console.log(ctx.chat);
  ctx.deleteMessage();
}

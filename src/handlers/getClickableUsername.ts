import { Context } from 'grammy';

export function getClickableUsername(ctx: Context) {
  return `[${ctx.from?.first_name}](tg://user?id=${ctx.from?.id})`;
}

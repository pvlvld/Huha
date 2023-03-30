import type { Context } from 'grammy';

type Username = string;

export function getClickableUsername(ctx: Context): Username {
  return `[${ctx.from?.first_name}](tg://user?id=${ctx.from?.id})`;
}

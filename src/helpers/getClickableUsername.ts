import { MyContext } from '../types/context';

type Username = string;

export function getClickableUsername(ctx: MyContext): Username {
  return `[${ctx.from?.full_name}](tg://user?id=${ctx.from?.id})`;
}

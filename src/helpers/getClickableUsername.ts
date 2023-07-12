import { MyContext } from '../types/context';

export function getClickableUsername(ctx: MyContext): string {
  if (!ctx.from) return '';
  return `[${ctx.from.full_name.replace(/[\[\]]/g, ' ')}](tg://user?id=${
    ctx.from?.id
  })`;
}

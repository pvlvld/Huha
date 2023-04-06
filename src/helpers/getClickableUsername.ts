import { MyContext } from '../types/context';

type Username = string;

export function getClickableUsername(ctx: MyContext): Username {
  if (!ctx.from) return '';
  return `[${ctx.from.full_name.replace(/(\[|\])/g, '')}](tg://user?id=${
    ctx.from?.id
  })`;
}

import type { Middleware } from 'grammy';
import type { MyContext } from '../types/context';

export function addFullNameField(): Middleware<MyContext> {
  return async (ctx, next) => {
    if (ctx.from) {
      ctx.from.full_name = `${ctx.from.first_name} ${
        ctx.from.last_name || ''
      }`.trim();
    }

    await next();
  };
}

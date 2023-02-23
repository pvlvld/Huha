import { Context } from 'grammy';
import { userHandler } from './userHandler';

export async function messageHandler(ctx: Context) {
  if (!ctx.msg || !ctx.chat || !ctx.from) return;

  if (await userHandler(ctx.from, ctx.chat)) {
    ctx.deleteMessage();
    return;
  }
}

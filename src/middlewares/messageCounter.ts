import type { NextFunction } from 'grammy';
import type { MyContext } from '../types/context';
import MessageStats from '../utils/messageStats';

export async function updateCounter(ctx: MyContext, next: NextFunction) {
  if (
    ctx.msg?.text ||
    ctx.msg?.caption ||
    ctx.msg?.animation ||
    ctx.msg?.document
  ) {
    MessageStats.count_msg();
  }
  await next();
}

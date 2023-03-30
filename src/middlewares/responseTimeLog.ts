import type { Context, NextFunction } from 'grammy';

export async function responseTimeLog(ctx: Context, next: NextFunction) {
  const start = +new Date();
  await next();
  const ms = +new Date() - start;
  console.log('Response time: %sms', ms);
}

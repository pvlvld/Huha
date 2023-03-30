import type { Context, NextFunction } from 'grammy';
import { errorHandler } from '../handlers/errorHandler';

const afterSeconds = 60;

function dateInSeconds() {
  return Math.round(Date.now() / 1000);
}

export async function ignoreOldMessages(ctx: Context, next: NextFunction) {
  if (ctx.msg?.date === undefined) return next();
  const updateDateInSeconds = ctx.msg?.date;
  if (dateInSeconds() - updateDateInSeconds < afterSeconds) {
    return next().catch((err) =>
      errorHandler(err, undefined, ignoreOldMessages.name)
    );
  }
}

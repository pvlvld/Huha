import type { NextFunction } from 'grammy';
import type { MyContext } from '../types/context';

let time_start = Date.now();

type Updates = {
  count: number;
  messages: number;
  time_start: number;
  seconds_since_start: () => number;
  reset: () => void;
};

export const updates: Updates = {
  count: 0,
  messages: 0,
  time_start: time_start,
  seconds_since_start: function () {
    return (Date.now() - time_start) / 1000 || 0;
  },
  reset: (date?: Date) => {
    time_start = date?.getMilliseconds() ?? Date.now();
    updates.count = 0;
    updates.messages = 0;
  },
};

export async function updateCounter(ctx: MyContext, next: NextFunction) {
  updates.count++;
  if (
    ctx.msg?.text ||
    ctx.msg?.caption ||
    ctx.msg?.animation ||
    ctx.msg?.document
  ) {
    updates.messages++;
  }
  await next();
}

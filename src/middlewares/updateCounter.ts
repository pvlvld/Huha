import type { NextFunction } from 'grammy';
import type { MyContext } from '../types/context';

const time_start = Date.now();

type Updates = {
  count: number;
  readonly time_start: number;
  seconds_since_start: () => number;
};

export const updates: Updates = {
  count: 0,
  time_start: time_start,
  seconds_since_start: function () {
    return (Date.now() - time_start) / 1000;
  },
};

export async function updateCounter(ctx: MyContext, next: NextFunction) {
  updates.count++;
  await next();
}

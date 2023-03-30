import type { Message } from '@grammyjs/types';

export function isForward(message: Message) {
  return !!message.forward_date;
}

import type { AdminInput } from '../types/db';
import { bot } from '../bot';
import * as cache from '../utils/cache';
import { formatAdminMany } from './formatAdmins';

export async function getChatAdmins(
  chat_id: number
): Promise<Set<AdminInput | []>> {
  return (
    cache.getAdmins(chat_id) ||
    formatAdminMany(await bot.api.getChatAdministrators(chat_id))
  );
}

import type { AdminInput } from '../types/db';
import { bot } from '../bot';
import * as cache from '../utils/cache';
import { formatAdminMany } from './formatAdmins';

export async function getChatAdmins(chat_id: number): Promise<Set<AdminInput>> {
  const admins = cache.getAdmins(chat_id);
  if (!admins.size)
    return formatAdminMany(await bot.api.getChatAdministrators(chat_id));
  return admins;
}

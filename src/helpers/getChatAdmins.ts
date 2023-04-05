import type { AdminInput } from '../types/db';
import { bot } from '../bot';
import * as cache from '../utils/cache';
import { formatAdminMany } from './formatAdmins';

export async function getChatAdmins(chat_id: number): Promise<Set<AdminInput>> {
  let admins = cache.getAdmins(chat_id);

  if (!admins.size) {
    const api_admins = await bot.api
      .getChatAdministrators(chat_id)
      .catch((e) => {
        return undefined;
      });
    if (api_admins) {
      admins = formatAdminMany(api_admins);
    }
  }

  return admins;
}

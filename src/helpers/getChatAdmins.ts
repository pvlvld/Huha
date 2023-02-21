import { bot } from '../bot';
import Cache from '../utils/cache';
import { Admins } from '../consts/types';

export async function getChatAdmins(chat_id: number) {
  const cacheKey = `${chat_id}_admins`;
  const admins: Admins =
    Cache.get(cacheKey) || (await bot.api.getChatAdministrators(chat_id));
  cacheSetAdmins(cacheKey, admins);
  return admins;
}

async function cacheSetAdmins(cacheKey: string, admins: Admins) {
  if (Cache.has(cacheKey)) return;
  Cache.set(cacheKey, admins);
}

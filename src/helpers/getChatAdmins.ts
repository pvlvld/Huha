import { bot } from '../bot';
import Cache from '../utils/cache';
import { Admin } from '../consts/types';

export async function getChatAdmins(chat_id: number): Promise<Set<Admin>> {
  const cacheKey = `${chat_id}_admins`;
  const admins: Set<Admin> = new Set(
    Cache.get(cacheKey) || (await bot.api.getChatAdministrators(chat_id))
  );
  cacheSetAdmins(cacheKey, admins);
  return admins;
}

async function cacheSetAdmins(cacheKey: string, admins: Set<Admin>) {
  if (Cache.has(cacheKey)) return;
  Cache.set(cacheKey, admins, 0);
}

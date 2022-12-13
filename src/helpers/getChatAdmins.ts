import { ChatMemberAdministrator, ChatMemberOwner } from '@grammyjs/types';
import { bot } from '../bot';
import { errorHandler } from '../handlers/errorHandler';
import Cache from '../utils/cache';

export async function getChatAdmins(
  chat_id: number | string
): Promise<(ChatMemberOwner | ChatMemberAdministrator)[] | undefined> {
  const cacheKey = `${chat_id}_admins`;
  if (Cache.has(cacheKey)) return Cache.get(cacheKey);

  const admins = await bot.api
    .getChatAdministrators(chat_id)
    .catch((err) => errorHandler(err, undefined, getChatAdmins.name));
  if (!admins) return undefined;
  Cache.set(cacheKey, admins);

  return admins;
}

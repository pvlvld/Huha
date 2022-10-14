import { Context } from 'grammy';
import { errorHandler } from '../handlers/errorHandler';
import Cache from '../utils/cache';

export async function getChatAdmins(ctx: Context): Promise<any> {
  const key = `${ctx.chat?.id}_admins`;
  if (Cache.has(key)) return Cache.get(key);
  const admins = await ctx
    .getChatAdministrators()
    .catch((err) => errorHandler(err, undefined, getChatAdmins.name));
  Cache.set(key, admins);
  if (!admins) return undefined;
  return admins;
}

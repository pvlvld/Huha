import { Context } from 'grammy';
import { errorHandler } from '../handlers/errorHandler';
import Cache from '../utils/cache';

export async function isAdmin(ctx: Context) {
  if (!!ctx.from?.id && !!ctx.chat?.id && ctx.from?.id === ctx.chat?.id)
    return true;
  if (ctx.from?.username === 'GroupAnonymousBot') return true;
  if (
    !!ctx.msg?.sender_chat &&
    !!ctx.msg.forward_from_chat &&
    ctx.msg.forward_from_chat.id === ctx.msg.sender_chat.id
  )
    return true;
  const admins = await getChatAdmins(ctx);
  if (!admins) return false;
  for (let i = 0; i < admins.length; i++) {
    if (
      admins[i].user.id === ctx.from?.id &&
      admins[i].can_delete_messages === true
    ) {
      return true;
    }
  }
  return false;
}

async function getChatAdmins(ctx: Context): Promise<any> {
  const key = `${ctx.chat?.id}_admins`;
  if (Cache.has(key)) {
    return Cache.get(key);
  } else {
    const admins = await ctx
      .getChatAdministrators()
      .catch((err) => errorHandler(err));
    Cache.set(key, admins);
    if (!admins) return undefined;
    return admins;
  }
}

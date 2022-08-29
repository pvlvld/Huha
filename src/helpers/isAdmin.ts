import { Context } from 'grammy';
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
  try {
    const admins = await getAdmins(ctx);
    for (let i = 0; i < admins.length; i++) {
      if (admins[i].user.id === ctx.from?.id) return true;
    }
  } catch (error) {
    console.error(`isAdmin\n${error}`);
  }
  return false;
}

async function getAdmins(ctx: Context): Promise<any> {
  const key = `${ctx.chat?.id}_admins`;
  if (Cache.has(key)) {
    return Cache.get(key);
  } else {
    const admins = await ctx.getChatAdministrators();
    Cache.set(key, admins);
    return admins;
  }
}

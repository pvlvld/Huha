import { User } from '@grammyjs/types';
import { Context } from 'grammy';
import { getChatAdmins } from './getChatAdmins';

export async function getChatOwner(ctx: Context): Promise<User | undefined> {
  const admins = await getChatAdmins(ctx);
  if (!admins) return;
  for (let i = 0; i < admins.length; i++) {
    if (admins[i].status === 'creator') {
      return admins[i].user;
    }
  }
  return;
}

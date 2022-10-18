import { User } from '@grammyjs/types';
import { getChatAdmins } from './getChatAdmins';

export async function getChatOwner(
  chat_id: number | string
): Promise<User | undefined> {
  const admins = await getChatAdmins(chat_id);
  if (!admins) return;

  for (let i = 0; i < admins.length; i++) {
    if (admins[i].status === 'creator') {
      return admins[i].user;
    }
  }
  return;
}

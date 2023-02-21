import { User } from '@grammyjs/types';
import { getChatAdmins } from './getChatAdmins';

export async function getChatOwner(chat_id: number): Promise<User | undefined> {
  const admins = await getChatAdmins(chat_id);

  return admins.find((user) => user.status === 'creator')?.user;
}

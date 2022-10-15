import { ChatMember } from '@grammyjs/types';
import { getChatMemberStatus } from './getChatMemberStatus';

const NOT_IN_CHAT_STATUSES = ['left', 'kicked', 'restricted'];

export async function isMemberNotInChat(
  chat_member: ChatMember
): Promise<boolean> {
  return NOT_IN_CHAT_STATUSES.includes(await getChatMemberStatus(chat_member));
}

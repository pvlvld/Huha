import { ChatMember } from '@grammyjs/types';
import { getChatMemberStatus } from './getChatMemberStatus';

const IN_CHAT_STATUSES = ['member', 'administrator', 'creator'];

export async function isMemberInChat(
  chat_member: ChatMember
): Promise<boolean> {
  return IN_CHAT_STATUSES.includes(await getChatMemberStatus(chat_member));
}

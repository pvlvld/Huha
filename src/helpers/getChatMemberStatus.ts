import { ChatMember } from '@grammyjs/types';
export async function getChatMemberStatus(member: ChatMember) {
  return member.status;
}

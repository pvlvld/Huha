import type { ChatMember } from "@grammyjs/types";

const IN_CHAT_STATUSES = ["member", "administrator", "creator"];

export async function isMemberInChat(
  chat_member: ChatMember,
): Promise<boolean> {
  return IN_CHAT_STATUSES.includes(chat_member.status);
}

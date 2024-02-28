import type { ChatMember } from "@grammyjs/types";

const NOT_IN_CHAT_STATUSES = ["left", "kicked", "restricted"];

export async function isMemberNotInChat(
  chat_member: ChatMember,
): Promise<boolean> {
  return NOT_IN_CHAT_STATUSES.includes(chat_member.status);
}

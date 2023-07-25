import type { GroupChat } from '../types/groupChat';
import { bot } from '../bot';

const CHAT_BLACKLIST = [-1001000000508];

export async function botJoinHandler(chat: GroupChat) {
  if (CHAT_BLACKLIST.includes(chat.id)) bot.api.leaveChat(chat.id);
}

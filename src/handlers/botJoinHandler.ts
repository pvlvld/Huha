import type { GroupChat } from '../types/groupChat';
import { bot } from '../bot';
import { DADDY } from '../consts/const';
import { getChatAdmins } from '../helpers/getChatAdmins';
import { delAdminGroups } from '../utils/cache';

const CHAT_BLACKLIST = [-1001000000508];

export async function botJoinHandler(chat: GroupChat) {
  if (CHAT_BLACKLIST.includes(chat.id)) bot.api.leaveChat(chat.id);

  const admins = await getChatAdmins(BigInt(chat.id));

  admins.forEach((admin) => delAdminGroups(admin.id));
}

import type { GroupChat } from '../types/groupChat';
import { bot } from '../bot';
import { DADDY } from '../consts/const';
import { getChatAdmins } from '../helpers/getChatAdmins';

const CHAT_BLACKLIST = [-1001000000508];

export async function botJoinHandler(chat: GroupChat) {
  if (CHAT_BLACKLIST.includes(chat.id)) bot.api.leaveChat(chat.id);

  const admins = await getChatAdmins(BigInt(chat.id));

  // bot.api.sendMessage(
  //   DADDY,
  //   `Join group id: ${chat.id}\nAdmins: ${JSON.stringify(
  //     Array.from(admins.values())
  //   )}`
  // );
}

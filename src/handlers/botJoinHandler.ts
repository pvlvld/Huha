import type { GroupChat } from '../types/groupChat';
import { bot } from '../bot';
import { DADDY } from '../consts/const';
import { getChatAdmins } from '../helpers/getChatAdmins';

export async function botJoinHandler(chat: GroupChat) {
  const admins = await getChatAdmins(chat.id);

  bot.api.sendMessage(
    DADDY,
    `Join group id: ${chat.id}\nAdmins: ${JSON.stringify(
      Array.from(admins.values())
    )}`
  );
}

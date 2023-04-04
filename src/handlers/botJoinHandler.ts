import type { GroupChat } from '../types/groupChat';
import { bot } from '../bot';
import { DADDY } from '../consts/const';
import * as dbGroup from '../db/group';
import { getChatSettings } from '../helpers/chatSettings';
import { getChatAdmins } from '../helpers/getChatAdmins';

export async function botJoinHandler(chat: GroupChat) {
  const admins = await getChatAdmins(chat.id);
  const username = String(chat.type !== 'group' ? chat.username : undefined);

  // TODO: fix case, when no admins
  dbGroup.createGroupWithAdminsMany(
    {
      id: chat.id,
      username,
      name: chat.title,
      settings: JSON.stringify(await getChatSettings(chat.id)),
    },
    admins
  );

  bot.api.sendMessage(
    DADDY,
    `Join group id: ${chat.id}\nAdmins: ${JSON.stringify(
      Array.from(admins.values())
    )}`
  );
}

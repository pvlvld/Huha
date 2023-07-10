import { bot } from '../bot';
import { DADDY } from '../consts/const';
import * as dbGroup from '../db/group';
import { getChatAdmins } from '../helpers/getChatAdmins';
import * as cache from '../utils/cache';

export async function botLeaveHandler(chat_id: bigint) {
  const admins = await getChatAdmins(chat_id);

  dbGroup.remove(chat_id);
  cache.remGroup(chat_id);

  bot.api.sendMessage(
    DADDY,
    `Leave group id: ${chat_id}\nAdmins: ${JSON.stringify(
      Array.from(admins.values())
    )}`
  );
}

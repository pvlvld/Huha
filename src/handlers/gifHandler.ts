import type { Chat, Message, User } from '@grammyjs/types';
import { bot } from '../bot';
import { errorHandler } from './errorHandler';
import { IS_DEBUG } from '../consts/const';
import { getChatSettingsParam } from '../helpers/chatSettings';
import { RU_GIFS } from '../consts/restricted.gifs';
import { MyChat } from '../types/context';
import { isFromAdmin } from '../helpers/isFromAdmin';

export async function gifHandler(message: Message, chat: MyChat, from: User) {
  const file_unique_id = message.document?.file_unique_id;
  if (!file_unique_id) return false;

  if (!chat.settings?.gif) return false;

  if (chat.settings.ignore_admins) {
    if (await isFromAdmin(message, chat, from, chat.settings.ignore_roles))
      return false;
  }

  if (IS_DEBUG()) {
    console.debug(
      `\nGIF ID: ${file_unique_id}\nFromID: ${from?.id} username: ${
        from?.username
      }\nRestricted: ${isRestricted(file_unique_id)}`
    );
  }

  if (isRestricted(file_unique_id)) {
    bot.api
      .deleteMessage(chat.id, message.message_id)
      .catch((err: any) => errorHandler(err, chat, gifHandler.name));

    console.log(`Restricted GIF\nFrom: ${JSON.stringify(from)}`);

    if (await getChatSettingsParam(BigInt(chat.id), 'raid_mode')) {
      bot.api.banChatMember(chat.id, from.id).catch(() => {});
      bot.api.deleteMessage(chat.id, message.message_id).catch(() => {});
      return true;
    }
  }
  return false;
}

function isRestricted(file_unique_id: string) {
  return RU_GIFS.indexOf(file_unique_id) !== -1;
}

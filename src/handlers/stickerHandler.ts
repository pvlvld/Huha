import type { MyChat, MyUser } from '../types/context';
import type { Message } from '@grammyjs/types';
import { bot } from '../bot';
import { errorHandler } from './errorHandler';
import { IS_DEBUG } from '../consts/const';
import { getChatSettingsParam } from '../helpers/chatSettings';
import { RU_STICKERS } from '../consts/restricted.stickers';
import { isFromAdmin } from '../helpers/isFromAdmin';

export async function stickerHandler(
  message: Message,
  chat: MyChat,
  from: MyUser
) {
  if (!message.sticker?.set_name) return false;
  if (!chat.settings?.stickers) return false;

  if (chat.settings.ignore_admins) {
    if (await isFromAdmin(message, chat, from, chat.settings.ignore_roles))
      return false;
  }

  const set_name = message.sticker.set_name.toLowerCase();
  const restricted = isRestricted(set_name);

  if (IS_DEBUG()) {
    console.debug(
      `\nSTICKER SET: ${set_name}\nFromID: ${from.id} username: ${from.username}\nRestricted: ${restricted}`
    );
  }

  if (restricted) {
    bot.api
      .deleteMessage(chat.id, message.message_id)
      .catch((err: any) => errorHandler(err, chat, stickerHandler.name));

    console.log(`Stick: ${set_name}\nFrom: ${JSON.stringify(from)}`);
    return true;
  }
  return false;
}

function isRestricted(set_name: string) {
  return RU_STICKERS.indexOf(set_name) !== -1;
}

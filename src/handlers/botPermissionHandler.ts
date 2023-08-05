import type {
  Chat,
  ChatMember,
  ChatMemberAdministrator,
} from '@grammyjs/types';
import { InputFile } from 'grammy';
import path from 'path';
import { bot } from '../bot';

import * as dotenv from 'dotenv';
dotenv.config({ path: `./.env` });

// TODO:
// 1. cache permissions onchange (?)

export async function botPermissionHandler(chat: Chat) {
  const BOT_INFO: ChatMemberAdministrator | ChatMember | void =
    await bot.api.getChatMember(chat.id, bot.botInfo.id);

  if (BOT_INFO.status === 'member') {
    await bot.api.sendAnimation(
      chat.id,
      new InputFile(path.join(__dirname, '../UI/gif/how_to_add_bot.mp4')),
      {
        caption:
          'Щоб мати змогу видаляти російську та захистити чат у випадку рейду росіян, боту потрібні права адміністратора.',
      }
    );
  }

  if (
    BOT_INFO.status === 'administrator' &&
    BOT_INFO.can_delete_messages === false
  ) {
    await bot.api.sendAnimation(
      chat.id,
      new InputFile(path.join(__dirname, '../UI/gif/how_to_add_bot.mp4')),
      { caption: 'Боту потрібні права на видалення повідомлень.' }
    );
  }

  return BOT_INFO;
}

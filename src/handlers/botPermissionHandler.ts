import { Chat, ChatMember, ChatMemberAdministrator } from '@grammyjs/types';
import { InputFile } from 'grammy';
import path from 'path';
import { bot } from '../bot';

import * as dotenv from 'dotenv';
dotenv.config({ path: `./.env` });

// TODO:
// 1. cache permissions onchange (?)

if (process.env.BOT_ID === undefined || process.env.BOT_ID === '')
  throw new Error('Bot ID required');

const BOT_ID = Number(process.env.BOT_ID);

export async function botPermissionHandler(chat: Chat) {
  // tg API first adds bot as a member and then gives admin rights,
  // so we need to wait before checking
  setTimeout(() => botPermissionHandlerFunc(chat), 1000);
}

export async function botPermissionHandlerFunc(chat: Chat) {
  if (!chat) return;
  const BOT_INFO: ChatMemberAdministrator | ChatMember | void = await bot.api
    .getChatMember(chat.id, BOT_ID)
    .catch(() => {});

  if (!BOT_INFO) return;

  if (BOT_INFO.status === 'member') {
    await bot.api
      .sendAnimation(
        chat.id,
        new InputFile(path.join(__dirname, '../UI/gif/how_to_add_bot.mp4')),
        { caption: 'Бот має бути адміністратором.' }
      )
      .catch(() => {});
    bot.api.leaveChat(chat.id).catch(() => {});
    return;
  }

  if (
    BOT_INFO.status === 'administrator' &&
    BOT_INFO.can_delete_messages === false
  ) {
    await bot.api
      .sendAnimation(
        chat.id,
        new InputFile(path.join(__dirname, '../UI/gif/how_to_add_bot.mp4')),
        { caption: 'Боту потрібні права на видалення повідомлень.' }
      )
      .catch(() => {});
    bot.api.leaveChat(chat.id).catch(() => {});
  }
}

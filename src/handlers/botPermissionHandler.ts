import { Chat, ChatMember, ChatMemberAdministrator } from '@grammyjs/types';
import { bot } from '../bot';

// TODO:
// 1. cache permissions onchange (?)

if (process.env.BOT_ID === undefined || process.env.BOT_ID === '')
  throw new Error('Bot ID required');

const BOT_ID = Number(process.env.BOT_ID);

export async function botPermissionHandler(chat: Chat) {
  const BOT_INFO: ChatMemberAdministrator | ChatMember =
    await bot.api.getChatMember(chat.id, BOT_ID);
  if (BOT_INFO.status === 'member') {
    await bot.api.sendMessage(chat.id, 'Бот має бути адміністратором.');
    bot.api.leaveChat(chat.id);
    return;
  }
  //@ts-expect-error
  if (BOT_INFO.can_delete_messages === false) {
    await bot.api.sendMessage(
      chat.id,
      'Боту потрібні права на видалення повідомлень.'
    );
    bot.api.leaveChat(chat.id);
    return;
  }
}

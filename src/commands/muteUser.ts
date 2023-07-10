import { Message, Chat, User } from '@grammyjs/types';
import { bot } from '../bot';
import { errorHandler } from '../handlers/errorHandler';
import { isFromAdmin } from '../helpers/isFromAdmin';
import { sendMessage } from '../helpers/sendMessage';
import { getChatSettings } from '../helpers/chatSettings';

// TODO:
// - possibility to temporary mute user
// - check bot restrict permissions

export async function muteUser(message: Message, chat: Chat, from: User) {
  if (!message.text) return;
  if (!(await isFromAdmin(message, chat, from))) return;

  const chat_id = chat.id;
  const command = message.text;
  const target_id = parseTargetId(command);
  const chat_settings = await getChatSettings(BigInt(chat_id));

  if (!target_id) {
    await sendMessage(
      message.message_id,
      chat,
      `Не вдалося розпізнати ID.\nКоманда повинна мати формат: !mute 123456..\nОтримати ID можна через бота:\n@Get_Channel_User_Telegram_ID_Bot`,
      chat_settings.reply_remove,
      30
    );
    return;
  }

  bot.api
    .restrictChatMember(chat_id, target_id, { can_send_messages: false })
    .catch(() => {});
}

function parseTargetId(command: string): number | undefined {
  const cmd_elements: any[] = command.split(' ', 2);
  return !isNaN(cmd_elements[1]) ? Number(cmd_elements[1]) : undefined;
}

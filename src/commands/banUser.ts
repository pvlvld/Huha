import { Message, Chat, User } from '@grammyjs/types';
import { bot } from '../bot';
import { errorHandler } from '../handlers/errorHandler';
import { isFromAdmin } from '../helpers/isFromAdmin';
import { isReply } from '../helpers/isReply';
import { sendMessage } from '../helpers/sendMessage';
import { getChatSettings } from '../helpers/chatSettings';

// TODO:
// - possibility to temporary ban user
// - receive only needs for work data
// - check bot ban permissions

export async function banUser(message: Message, chat: Chat, from: User) {
  if (!from.id || !message || !message.text || !chat) return;
  if (!(await isFromAdmin(message, chat, from))) return;

  const chat_id = chat.id;
  const command = message.text;
  const target_id = parseTargetId(command, message);
  const chat_settings = await getChatSettings(BigInt(chat_id));

  if (!target_id) {
    await sendMessage(
      message.message_id,
      chat,
      `Не вдалося розпізнати ID.\nКоманда повинна мати формат: !ban 123456..\nОтримати ID можна через бота:\n@chatIDrobot`,
      chat_settings.reply_remove,
      chat_settings.reply_ttl
    );
    return;
  }
  bot.api.banChatMember(chat_id, target_id).catch((error) => {
    errorHandler(error, chat, banUser.name);
    sendMessage(
      message.message_id,
      chat,
      `Не вдалося заблокувати вказаний ID.\nОтримати ID можна через бота:\n@chatIDrobot`,
      chat_settings.reply_remove,
      chat_settings.reply_ttl
    );
  });
}

function parseTargetId(command: string, message: Message): number | undefined {
  const cmd_elements: any[] = command.split(/\s+/, 2);
  if (!isNaN(cmd_elements[1])) return Number(cmd_elements[1]);
  if (isReply(message)) return Number(message.reply_to_message?.from?.id);

  return undefined;
}

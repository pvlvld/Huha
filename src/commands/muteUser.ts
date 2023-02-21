import { Message, Chat, User } from '@grammyjs/types';
import { bot } from '../bot';
import { errorHandler } from '../handlers/errorHandler';
import { isFromAdmin } from '../helpers/isFromAdmin';
import { sendMessage } from '../helpers/sendMessage';

// TODO:
// - possibility to temporary mute user
// - check bot restrict permissions

export async function muteUser(message: Message, chat: Chat, from: User) {
  if (!from.id || !message || !message.text || !chat) return;
  if (!(await isFromAdmin(message, chat, from))) return;
  const chat_id = chat.id;
  const command = message.text;
  const target_id = parseTargetId(command);
  if (!target_id) {
    await sendMessage(
      message.message_id,
      chat,
      `Не вдалося розпізнати ID.\nКоманда повинна мати формат: !mute 123456..\nОтримати ID можна через бота:\n@Get_Channel_User_Telegram_ID_Bot`
    );
    return;
  }

  bot.api
    .restrictChatMember(
      chat_id,
      target_id,
      { can_send_messages: false }
      //@ts-ignore
      // Date.now() + 3600
    )
    .catch((error) => {
      errorHandler(error);
      sendMessage(message.message_id, chat, error);
    });
}

function parseTargetId(command: string): number | undefined {
  const cmd_elements: any[] = command.split(' ', 2);
  return !isNaN(cmd_elements[1]) ? Number(cmd_elements[1]) : undefined;
}

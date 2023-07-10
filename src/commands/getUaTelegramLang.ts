import { Message, Chat } from '@grammyjs/types';
import { errorHandler } from '../handlers/errorHandler';
import { deleteMessage } from '../helpers/deleteMessage';
import { sendMessage } from '../helpers/sendMessage';

export async function getUkrainianTelegramLang(message: Message, chat: Chat) {
  await sendMessage(
    message.message_id,
    chat,
    'Українізувати тг -> t.me/setlanguage/uk',
    false,
    0
  ).catch((err): any => errorHandler(err, chat, getUkrainianTelegramLang.name));
  deleteMessage(BigInt(chat.id), message.message_id);
}

import { bot } from '../bot';
import { errorHandler } from '../handlers/errorHandler';

export async function deleteMessage(chat_id: number, message_id: number) {
  bot.api
    .deleteMessage(chat_id, message_id)
    .catch((err) => errorHandler(err, undefined, deleteMessage.name));
}

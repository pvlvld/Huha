import { bot } from './bot';

export async function deleteMessage(chat_id: number, message_id: number) {
  try {
    bot.api.deleteMessage(chat_id, message_id);
  } catch (error) {
    console.error(error);
  }
}

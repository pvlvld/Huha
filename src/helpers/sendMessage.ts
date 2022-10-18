import { Message, Chat } from '@grammyjs/types';
import { bot } from '../bot';
import { DEFAULT_TTL } from '../consts/const';
import { errorHandler } from '../handlers/errorHandler';
import Cache from '../utils/cache';
import { prepareStringForMarkdown } from './prepareStringForMarkdown';

export async function sendMessage(
  message: Message,
  chat: Chat,
  text: string,
  selfDestruct: boolean = true
) {
  try {
    if (!message || !chat) return;
    if (Cache.has(`${chat.id}_sendMessageLimit`)) return;

    const reply = await bot.api
      .sendMessage(chat.id, prepareStringForMarkdown(text), {
        reply_to_message_id: message.message_id,
        parse_mode: 'Markdown',
      })
      .catch((err: any) => errorHandler(err, chat, sendMessage.name));
    if (!reply) return;
    if (selfDestruct === true && !!reply.chat) {
      setTimeout(() => {
        bot.api
          .deleteMessage(reply.chat.id, reply.message_id)
          .catch((err: any) => errorHandler(err, chat, sendMessage.name));
      }, DEFAULT_TTL);
    }
    return reply;
  } catch (error: any) {
    console.error(error);
    if (error.error_code == 429) {
      Cache.set(`${chat.id}_sendMessageLimit`, true, 120);
    }
    return;
  }
}

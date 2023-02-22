import { Message, Chat } from '@grammyjs/types';
import { bot } from '../bot';
import { DEFAULT_TTL } from '../consts/const';
import { errorHandler } from '../handlers/errorHandler';
import Cache from '../utils/cache';
import sleep from '../utils/sleep';
import { prepareStringForMarkdown } from './prepareStringForMarkdown';

export async function sendMessage(
  message_id: number,
  chat: Chat,
  text: string,
  selfDestruct: boolean = true
) {
  try {
    if (Cache.has(`${chat.id}_sendMessageLimit`)) return;

    const reply = await bot.api.sendMessage(
      chat.id,
      prepareStringForMarkdown(text),
      {
        reply_to_message_id: message_id,
        parse_mode: 'Markdown',
      }
    );

    if (selfDestruct) {
      await sleep(DEFAULT_TTL);
      await bot.api.deleteMessage(reply.chat.id, reply.message_id);
    }
    return reply;
  } catch (error: any) {
    errorHandler(error, chat, sendMessage.name);
    if (error.error_code == 429) {
      Cache.set(`${chat.id}_sendMessageLimit`, true, 120);
    }
    return;
  }
}

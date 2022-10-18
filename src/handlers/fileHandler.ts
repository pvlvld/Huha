import { Document, Chat, Message } from '@grammyjs/types';
import { bot } from '../bot';
import { errorHandler } from './errorHandler';

//only in lowercase
//TODO: move to DB
const RESTRICTED_FILE_EXT = ['.exe', '.apk'];

export function fileHandler(message: Message, chat: Chat) {
  if (message.document?.file_name === undefined) return;
  const currentFileName = message.document.file_name.toLowerCase();

  for (let i = 0; i < RESTRICTED_FILE_EXT.length; i++) {
    if (currentFileName?.endsWith(RESTRICTED_FILE_EXT[i])) {
      bot.api
        .deleteMessage(chat.id, message.message_id)
        .catch((err: any) => errorHandler(err, chat, fileHandler.name));
      // ctx
      //   .deleteMessage()
      //   .catch((err: any) => errorHandler(err, chat, fileHandler.name));
      break;
    }
  }
}

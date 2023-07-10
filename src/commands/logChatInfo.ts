import { Chat, Message } from '@grammyjs/types';
import { deleteMessage } from '../helpers/deleteMessage';

export function logChatInfo(message: Message, chat: Chat) {
  deleteMessage(BigInt(chat.id), message.message_id);
  console.log(chat);
}

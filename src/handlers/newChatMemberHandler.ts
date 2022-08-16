import { Context } from 'grammy';
import { sendMessage } from '../helpers//sendMessage';

type message = string;

type ChatWelcomeMessage = { [chat_id: number]: message };

// TODO: implement possibility to use menus
// chat_id: message
const CHAT_WELCOME_MESSAGES: ChatWelcomeMessage = {
  '-1234567890123': 'Hello Username!', //example
  '-1001607378932': '',
};

function getChatWelcomeMessage(chat_id: number): string {
  return CHAT_WELCOME_MESSAGES[chat_id];
}

export function newChatMemberHandler(ctx: Context) {
  if (ctx.chat === undefined) return;

  const WELCOME_MESSAGE = getChatWelcomeMessage(ctx.chat.id);
  if (WELCOME_MESSAGE === undefined || WELCOME_MESSAGE === '') return;

  sendMessage(ctx, WELCOME_MESSAGE);
}

import { Context } from 'grammy';
import { insertTemplate } from '../helpers/insertTemplate';
import { getClickableUsername } from './getClickableUsername';

type message = string;

type ChatWelcomeMessage = { [chat_id: number]: message };

// TODO: implement possibility to use menus
// chat_id: message
const CHAT_WELCOME_MESSAGES: ChatWelcomeMessage = {
  '-1234567890123': 'Hello Username!', //example
  '-1001607378932': `Hello, %USERNAME%\! Read rules and have fun!`,
};

function getChatWelcomeMessage(chat_id: number): message {
  const CHAT_WELCOME_MESSAGE = CHAT_WELCOME_MESSAGES[chat_id];
  return CHAT_WELCOME_MESSAGE;
}

export async function newChatMemberHandler(ctx: Context) {
  if (ctx.chat === undefined) return;

  const WELCOME_MESSAGE = insertTemplate(
    getChatWelcomeMessage(ctx.chat.id),
    ctx
  );

  if (!WELCOME_MESSAGE) return;

  ctx.reply(WELCOME_MESSAGE, {
    reply_to_message_id: ctx.msg?.message_id,
    parse_mode: 'Markdown',
  });
}

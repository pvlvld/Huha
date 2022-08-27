import { Context } from 'grammy';
import { CHAT_WELCOME_MESSAGES } from '../consts/chatWelcomeMesages';
import { insertTemplate } from '../helpers/insertTemplate';

type message = string;

// TODO: implement possibility to use menus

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

import { Context } from 'grammy';
import { bot } from '../bot';
import { CHAT_WELCOME_MESSAGES } from '../consts/chatWelcomeMesages';
import { insertMessageTemplate } from '../helpers/insertMessageTemplates';
import { userHandler } from './userHandler';

// TODO: implement possibility to use menus

function getChatWelcomeMessage(chat_id: number): string {
  const CHAT_WELCOME_MESSAGE = CHAT_WELCOME_MESSAGES[chat_id];
  return CHAT_WELCOME_MESSAGE;
}

export async function newChatMemberHandler(
  ctx: Filter<Context, 'message:new_chat_members'>
) {
  if (!ctx.chat || !ctx.from) return;
  const isBadUser = userHandler(ctx.from, ctx.chat);

  const RAW_WELCOME_MESSAGE = getChatWelcomeMessage(ctx.chat.id);
  if (!RAW_WELCOME_MESSAGE) return;

  const FORMATTED_WELCOME_MESSAGE = insertMessageTemplate(
    RAW_WELCOME_MESSAGE,
    ctx
  );

  const greetingMsg = ctx.reply(FORMATTED_WELCOME_MESSAGE, {
    reply_to_message_id: ctx.msg?.message_id,
    parse_mode: 'Markdown',
  });
  if (await isBadUser)
    bot.api.deleteMessage(ctx.chat.id, (await greetingMsg).message_id);
}

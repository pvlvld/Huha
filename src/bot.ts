import * as dotenv from 'dotenv';
dotenv.config({ path: `./.env` });

import { Bot } from 'grammy';
import { ignoreOldMessages } from './middlewares/ignoreOldMessages';
import { POLINA_SOCIAL_LINKS } from './UI/menus/polina/polinaSocialLinks';
import { is_debug } from './consts/const';
import { getCommandRegExp } from './helpers/getCommandRegExp';
import { logChatInfo } from './commands/logChatInfo';
import { getUkrainianTelegramLang } from './commands/getUaTelegramLang';
import { sendMenuWithImg } from './commands/sendSocialLinks';
import { deleteMessage } from './commands/deleteMessage';
import { newChatMemberHandler } from './handlers/newChatMemberHandler';
import { messageHandler } from './handlers/messageHandler';

if (process.env.BOT_TOKEN === undefined || process.env.BOT_TOKEN === '')
  throw new Error('Token required');

const bot = new Bot(process.env.BOT_TOKEN);

if (is_debug()) {
  bot.use(async (ctx, next) => {
    const start = +new Date();
    await next();
    const ms = +new Date() - start;
    console.log('Response time: %sms', ms);
  });
}

bot.use(ignoreOldMessages);

bot.use(POLINA_SOCIAL_LINKS);

bot.hears(getCommandRegExp('c'), async (ctx) => logChatInfo(ctx));

bot.hears(getCommandRegExp('tg'), async (ctx) => getUkrainianTelegramLang(ctx));

bot.hears(getCommandRegExp('s'), async (ctx) => {
  if (ctx.chat?.id !== -1001610224897) return; // available only for Поліна і Дрочілки group
  sendMenuWithImg(ctx);
});

bot.hears(getCommandRegExp('d'), async (ctx: any) => deleteMessage(ctx));

bot.on(':new_chat_members', async (ctx) => newChatMemberHandler(ctx));

bot.on('edited_message', async (ctx) => {
  try {
    messageHandler(ctx);
  } catch (error) {
    console.error(error);
  }
});

bot.on('message', async (ctx) => {
  try {
    messageHandler(ctx);
  } catch (error) {
    console.error(error);
  }
});

export { bot };

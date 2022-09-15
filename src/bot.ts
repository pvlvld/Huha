import * as dotenv from 'dotenv';
dotenv.config({ path: `./.env` });

import { Bot } from 'grammy';
import { ignoreOldMessages } from './middlewares/ignoreOldMessages';
import { POLINA_SOCIAL_LINKS } from './UI/menus/polina/polinaSocialLinks';
import { IS_DEBUG } from './consts/const';
import { getCommandRegExp } from './helpers/getCommandRegExp';
import { logChatInfo } from './commands/logChatInfo';
import { getUkrainianTelegramLang } from './commands/getUaTelegramLang';
import { sendMenuWithImg } from './commands/sendSocialLinks';
import { deleteMessage } from './commands/deleteMessage';
import { newChatMemberHandler } from './handlers/newChatMemberHandler';
import { messageHandler } from './handlers/messageHandler';
import { responseTimeLog } from './middlewares/responseTimeLog';
import { MyBot } from './consts/types';
import { forwardHandler } from './handlers/forwardHandler';
import { botPermissionHandler } from './handlers/botPermissionHandler';
import { voiceMsgHandler } from './handlers/voiceMsgHandler';
import { banUser } from './commands/banUser';

if (process.env.BOT_TOKEN === undefined || process.env.BOT_TOKEN === '')
  throw new Error('Token required');

const bot = new Bot(process.env.BOT_TOKEN) as MyBot;
bot.daddy = 100000000;

// middlewares
if (IS_DEBUG()) {
  bot.use(responseTimeLog);
}

bot.use(ignoreOldMessages);

// menus
bot.use(POLINA_SOCIAL_LINKS);

// commands
bot.hears(getCommandRegExp('c'), async (ctx) => logChatInfo(ctx));

bot.hears(getCommandRegExp('tg'), async (ctx) => getUkrainianTelegramLang(ctx));

bot.hears(getCommandRegExp('s'), async (ctx) => {
  if (ctx.chat?.id !== -1001610224897) return; // available only for Поліна і Дрочілки group
  sendMenuWithImg(ctx);
});

bot.hears(getCommandRegExp('d'), async (ctx) => deleteMessage(ctx));

bot.hears(getCommandRegExp('b'), async (ctx) => {
  if (ctx.chat?.id !== -1001610224897) return; // available only for Поліна і Дрочілки group
  await banUser(ctx);
  ctx.deleteMessage();
});

// handlers
bot.on('my_chat_member', async (ctx) => botPermissionHandler(ctx.chat));

bot.on(':new_chat_members:me', async (ctx) => {
  ctx.reply('Слава Україні!');
  botPermissionHandler(ctx.chat);
});

bot.on(':new_chat_members', async (ctx) => newChatMemberHandler(ctx));

// ignore channel posts
bot.on('channel_post', () => {
  return;
});

bot.on('edited_message', async (ctx) => messageHandler(ctx));

bot.on('msg:forward_date', async (ctx) => forwardHandler(ctx));

bot.on('message:voice', async (ctx) => voiceMsgHandler(ctx));

bot.on('message', async (ctx) => messageHandler(ctx));

export { bot };

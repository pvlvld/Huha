import { Bot } from 'grammy';
import { ignoreOldMessages } from '../middlewares/ignoreOldMessages';
import * as dotenv from 'dotenv';
import { POLINA_SOCIAL_LINKS } from '../UI/menus/polina/polinaSocialLinks';
import { is_debug } from '../consts/const';
dotenv.config({ path: `./.env` });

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

export { bot };

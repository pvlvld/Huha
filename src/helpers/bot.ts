import { Bot } from 'grammy';
import { ignoreOldMessages } from '../middlewares/ignoreOldMessages';
import * as dotenv from 'dotenv';
dotenv.config({ path: `./.env` });

if (process.env.BOT_TOKEN === undefined || process.env.BOT_TOKEN === '')
  throw new Error('Token required');

const bot = new Bot(process.env.BOT_TOKEN);

if (process.env.DEBUG === 'true') {
  bot.use(async (ctx, next) => {
    const start = +new Date();
    await next();
    const ms = +new Date() - start;
    console.debug('Response time: %sms', ms);
    console.debug(next.name);
  });
}

bot.use(ignoreOldMessages);

export { bot };

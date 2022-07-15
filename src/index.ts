import { bot } from './helpers/bot';
import { messageHandler } from './helpers/messageHandler';
import * as dotenv from 'dotenv';
dotenv.config({ path: `./.env` });

const alias = '!';

// TEMP
// Do use Cluster! (and write good code 🥴)
process.on('uncaughtException', function (err) {
  console.error(err);
  console.log('Node NOT Exiting...');
});
// TEMP

function getCommandRegExp(command: string): RegExp {
  return new RegExp(`^(${alias}${command})$`, 'i');
}

bot.hears(getCommandRegExp('c'), async (ctx) => {
  console.log(ctx.chat);
  ctx.deleteMessage();
});

bot.on('message', async (ctx) => {
  try {
    messageHandler(ctx);
  } catch (error) {
    console.error(error);
  }
});

bot.start();

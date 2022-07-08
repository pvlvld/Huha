import { bot } from './helpers/bot';
import { messageHandler } from './helpers/messageHandler';
import * as dotenv from 'dotenv';
dotenv.config({ path: `./.env` });

// TEMP
// Do use Cluster! (and write good code 🥴)
process.on('uncaughtException', function (err) {
  console.error(err);
  console.log('Node NOT Exiting...');
});
// TEMP

bot.hears('!C', async (ctx) => {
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

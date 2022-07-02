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

bot.on('message', (ctx) => hear(ctx));

bot.launch({
  allowedUpdates: ['edited_message', 'message', 'chat_member'],
});

async function hear(ctx: any) {
  // console.log(ctx.message);
  try {
    messageHandler(ctx);
  } catch (error) {
    console.error(error);
  }
}

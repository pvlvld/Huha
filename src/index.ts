import { bot } from './bot';
import express from 'express';
import { GrammyError, webhookCallback, HttpError } from 'grammy';
import { ENV } from './consts/const';
// TODO:
// Write good code!
// DB: PostgreSQL
// user settings for chats
// logging, tests(?)
// admin panel site
// Use worker threads(?)
// pm2(?)
process.on('uncaughtException', function (err) {
  console.error(err);
  console.log('Node NOT Exiting...');
});

const domain = String(process.env.DOMAIN);
const webhookPath = String(process.env.BOT_TOKEN);

const app = express();

app.use(express.json());
app.use(`/${webhookPath}`, webhookCallback(bot, 'express'));

function getDate() {
  return new Date().toLocaleString('uk', {
    timeZone: 'Europe/Kyiv',
  });
}

bot.catch((err) => {
  const ctx = err.ctx;
  console.error(`Error while handling update ${ctx.update.update_id}:`);
  const e = err.error;
  if (e instanceof GrammyError) {
    console.error('Error in request:', e.description);
  } else if (e instanceof HttpError) {
    console.error('Could not contact Telegram:', e);
  } else {
    console.error('Unknown error:', e);
  }
});

if (ENV !== 'production') {
  bot.api.deleteWebhook();
  bot.start({
    drop_pending_updates: true,
    allowed_updates: [
      'message',
      'my_chat_member',
      'chat_member',
      'edited_message',
      'callback_query',
    ],
  });
  console.log('Bot is started.');
} else {
  app.listen(Number(process.env.PORT), async () => {
    console.log(`Webhook is on. ${getDate()}`);
    await bot.api.setWebhook(`https://${domain}/${webhookPath}`);
  });
}

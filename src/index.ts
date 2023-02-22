import { bot } from './bot';
import express from 'express';
import { webhookCallback } from 'grammy';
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

import { bot } from './helpers/bot';
import { messageHandler } from './handlers/messageHandler';
import { sendMenuWithImg } from './commands/sendSocialLinks';
import { newChatMemberHandler } from './handlers/newChatMemberHandler';
import { getCommandRegExp } from './helpers/getCommandRegExp';
import { logChatInfo } from './commands/logChatInfo';
import { getUkrainianTelegramLang } from './commands/getUaTelegramLang';
import { deleteMessage } from './commands/deleteMessage';

// TODO:
// - Do use Cluster! (and write good code)
process.on('uncaughtException', function (err) {
  console.error(err);
  console.log('Node NOT Exiting...');
});

bot.hears(getCommandRegExp('c'), async (ctx) => logChatInfo(ctx));

bot.hears(getCommandRegExp('tg'), async (ctx) => getUkrainianTelegramLang(ctx));

bot.hears(getCommandRegExp('s'), async (ctx) => {
  sendMenuWithImg(ctx);
});

bot.hears(getCommandRegExp('d'), async (ctx: any) => deleteMessage(ctx));

bot.on(':new_chat_members', async (ctx) => newChatMemberHandler(ctx));

bot.on('message', async (ctx) => {
  try {
    messageHandler(ctx);
  } catch (error) {
    console.error(error);
  }
});

bot.start({ drop_pending_updates: true });

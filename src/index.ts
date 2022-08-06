import { bot } from './helpers/bot';
import { messageHandler } from './helpers/messageHandler';
import * as dotenv from 'dotenv';
import { isReply } from './helpers/isReply';
import { deleteMessage } from './helpers/deleteMessage';
import { isAdmin } from './helpers/isAdmin';
import { sendSocialLinks } from './commands/sendSocialLinks';
import { sendMessage } from './helpers/sendMessage';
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

bot.hears(getCommandRegExp('tg'), async (ctx) => {
  await sendMessage(ctx, 'Українізувати тг -> t.me/setlanguage/uk', false);
  ctx.deleteMessage();
});

bot.hears(getCommandRegExp('s'), async (ctx) => {
  if (ctx.chat.id !== -1001610224897) return; //чек чи це група Поліни. Тимчасовий костиль.
  sendSocialLinks(ctx);
});

bot.hears(getCommandRegExp('d'), async (ctx: any) => {
  if (!(await isAdmin(ctx))) return;
  if (!isReply(ctx)) return;
  ctx.deleteMessage();
  deleteMessage(ctx.chat.id, ctx.msg.reply_to_message.message_id);
});

bot.on('message', async (ctx) => {
  try {
    messageHandler(ctx);
  } catch (error) {
    console.error(error);
  }
});

bot.start({ drop_pending_updates: true });

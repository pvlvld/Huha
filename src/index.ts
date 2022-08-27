import { bot } from './helpers/bot';
import { messageHandler } from './handlers/messageHandler';
import { isReply } from './helpers/isReply';
import { deleteMessage } from './helpers/deleteMessage';
import { isAdmin } from './helpers/isAdmin';
import { sendMenuWithImg } from './commands/sendSocialLinks';
import { sendMessage } from './helpers/sendMessage';
import { newChatMemberHandler } from './handlers/newChatMemberHandler';

const is_debug = !!process.env.DEBUG || process.argv.includes('DEBUG');

// TODO:
// - Do use Cluster! (and write good code 🥴)
process.on('uncaughtException', function (err) {
  console.error(err);
  console.log('Node NOT Exiting...');
});

const alias = '!';

if (is_debug) {
  bot.use(async (ctx, next) => {
    const start = +new Date();
    await next();
    const ms = +new Date() - start;
    console.log('Response time: %sms', ms);
  });
}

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
  // if (ctx.chat.id !== -1001610224897) return; //чек чи це група Поліни. Тимчасовий костиль.
  sendMenuWithImg(ctx);
});

bot.hears(getCommandRegExp('d'), async (ctx: any) => {
  if (!(await isAdmin(ctx))) return;
  if (!isReply(ctx)) return;
  ctx.deleteMessage();
  deleteMessage(ctx.chat.id, ctx.msg.reply_to_message.message_id);
});

bot.on(':new_chat_members', async (ctx) => newChatMemberHandler(ctx));

bot.on('message', async (ctx) => {
  try {
    messageHandler(ctx);
  } catch (error) {
    console.error(error);
  }
});

bot.start({ drop_pending_updates: true });

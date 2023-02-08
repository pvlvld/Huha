import { Bot } from 'grammy';
import { ignoreOldMessages } from './middlewares/ignoreOldMessages';
import { BOT_TOKEN, IS_DEBUG, ENV } from './consts/const';
import { getCommandRegExp } from './helpers/getCommandRegExp';
import { logChatInfo } from './commands/logChatInfo';
import { getUkrainianTelegramLang } from './commands/getUaTelegramLang';
import { sendMenuWithImg } from './commands/sendSocialLinks';
import { deleteMessage } from './commands/deleteMessage';
import { newChatMemberHandler } from './handlers/newChatMemberHandler';
import { messageHandler } from './handlers/messageHandler';
import { responseTimeLog } from './middlewares/responseTimeLog';
import { MyBot } from './consts/types';
import { forwardHandler } from './handlers/forwardHandler';
import { botPermissionHandler } from './handlers/botPermissionHandler';
import { voiceMsgHandler } from './handlers/voiceMsgHandler';
import { banUser } from './commands/banUser';
import { getChatOwner } from './helpers/getChatOwner';
import { prepareStringForMarkdown } from './helpers/prepareStringForMarkdown';
import { removeChatKeyboard, setChatKeyboard } from './commands/cleanChatMenu';
import { muteUser } from './commands/muteUser';
import Cache from './utils/cache';
import { isFromAdmin } from './helpers/isFromAdmin';
import { privateChatHandler } from './handlers/privateChatHandler';

const bot = new Bot(BOT_TOKEN) as MyBot;
bot.daddy = 100000000;

// middlewares
if (IS_DEBUG()) {
  bot.use(responseTimeLog);
}

bot.use(ignoreOldMessages);

// commands
// bot.command(['help', 'start'], (ctx) => ctx.reply('test'));

bot.hears(getCommandRegExp('chat_info'), async (ctx) =>
  logChatInfo(ctx.msg, ctx.chat)
);

bot.hears(getCommandRegExp('tg'), async (ctx) =>
  getUkrainianTelegramLang(ctx.msg, ctx.chat)
);

bot.hears(getCommandRegExp('polina_links'), async (ctx) => {
  if (ctx.chat?.id !== -1001610224897) return; // available only for Поліна і Дрочілки group
  sendMenuWithImg(ctx.msg, ctx.chat);
});

bot.hears(getCommandRegExp('fullru'), async (ctx) => {
  ctx.deleteMessage();

  if (!ctx.msg || !ctx.chat || !ctx.from) return;
  if (!(await isFromAdmin(ctx.msg, ctx.chat, ctx.from))) return;

  if (Cache.get(`${ctx.chat.id}_fullvocabulary_on`) === true) {
    Cache.set(`${ctx.chat.id}_fullvocabulary_on`, false, 0);
    ctx.reply('Повнословникову перевірку вимкнено.');
    return;
  }
  Cache.set(`${ctx.chat.id}_fullvocabulary_on`, true, 0);
  ctx.reply('Увімкнено повнословникову перевірку.');
});

bot.hears(getCommandRegExp('hraid'), async (ctx) => {
  ctx.deleteMessage();

  if (!ctx.msg || !ctx.chat || !ctx.from) return;
  if (!(await isFromAdmin(ctx.msg, ctx.chat, ctx.from))) return;

  if (Cache.get(`${ctx.chat.id}_raid_mode`) === true) {
    Cache.set(`${ctx.chat.id}_raid_mode`, false, 0);
    ctx.reply('Режим рейду вимкнено.');
    return;
  }
  Cache.set(`${ctx.chat.id}_raid_mode`, true, 0);
  ctx.reply('Увімкнено режим рейду.');
});

bot.hears(getCommandRegExp('del'), async (ctx) => deleteMessage(ctx));

bot.hears(getCommandRegExp('ban'), async (ctx) => {
  if (ctx.chat?.id !== -1001610224897) return; // available only for Поліна і Дрочілки group
  if (!ctx.from) return;
  await banUser(ctx.msg, ctx.chat, ctx.from);
  ctx.deleteMessage();
});

bot.hears(getCommandRegExp('mute'), async (ctx) => {
  if (ctx.chat?.id !== -1001610224897) return; // available only for Поліна і Дрочілки group
  if (!ctx.from) return;
  await muteUser(ctx.msg, ctx.chat, ctx.from);
  ctx.deleteMessage();
});

// -TEST COMMAND

bot.hears(getCommandRegExp('remove_keyboard'), async (ctx) => {
  // if (ctx.chat?.id !== -1001610224897) return; // available only for Поліна і Дрочілки group
  removeChatKeyboard(ctx);
});

// bot.hears(getCommandRegExp('set_keyboard'), async (ctx) => {
//   // if (ctx.chat?.id !== -1001610224897) return; // available only for Поліна і Дрочілки group
//   setChatKeyboard(ctx);
// });

bot.hears('ПРИБРАТИ КЛЯТУ КНОПКУ', async (ctx) => {
  // if (ctx.chat?.id !== -1001610224897) return; // available only for Поліна і Дрочілки group
  removeChatKeyboard(ctx);
});

bot.hears(getCommandRegExp('memory'), async (ctx) => {
  ctx.reply(
    `The script uses approximately ${
      Math.round((process.memoryUsage().heapUsed / 1024 / 1024) * 100) / 100
    } MB`
  );
  ctx.deleteMessage();
});

bot.hears('ПРИБРАТИ КЛЯТЕ МЕНЮ', async (ctx) => {
  // if (ctx.chat?.id !== -1001610224897) return; // available only for Поліна і Дрочілки group
  removeChatKeyboard(ctx);
});

// handlers
bot.filter(
  (ctx) => ctx.chat?.type === 'private',
  async (ctx) => privateChatHandler(ctx)
);

bot.on('my_chat_member', async (ctx) => {
  // tg API first adds bot as a member and then gives admin rights,
  // so we need to wait before checking
  setTimeout(async () => {
    const BOT_INFO = await botPermissionHandler(ctx.chat);
    const CHAT_OWNER = await getChatOwner(ctx.chat.id);

    bot.api.sendMessage(
      bot.daddy,
      prepareStringForMarkdown(
        `
        New Chat:

        Title: ${ctx.chat?.type !== 'private' ? ctx.chat?.title : '-'}
        @${ctx.chat?.type !== 'group' ? ctx.chat?.username || '-' : '-'}
        ID: ${ctx.chat?.id}

        Owner:
        Name: [${CHAT_OWNER?.first_name} ${
          CHAT_OWNER?.last_name || ''
        }](tg://user?id=${CHAT_OWNER?.id})
        Tag: @${CHAT_OWNER?.username || '-'}
      
      Status: ${BOT_INFO?.status || '-'}
      Can delMsg: ${
        BOT_INFO?.status == 'administrator'
          ? BOT_INFO?.can_delete_messages
          : '-'
      }`
      ),
      {
        parse_mode: 'Markdown',
      }
    );
  }, 10000);
});

bot.on(':new_chat_members:me', async (ctx) => {
  ctx.reply('Слава Україні!');
});

bot.on(':new_chat_members', async (ctx) => newChatMemberHandler(ctx));

// ignore channel posts
bot.on('channel_post', () => {
  return;
});

bot.on('edited_message', async (ctx) => messageHandler(ctx));

bot.on('msg:forward_date', async (ctx) => forwardHandler(ctx.msg, ctx.chat));

// bot.on('message:voice', async (ctx) => voiceMsgHandler(ctx));
// bot.on('message:video_note', async (ctx) => voiceMsgHandler(ctx));

bot.on('message', async (ctx) => messageHandler(ctx));

export { bot };

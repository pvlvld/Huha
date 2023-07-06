import { Bot, matchFilter, session } from 'grammy';
import { type MyContext } from './types/context';
import { conversations, createConversation } from '@grammyjs/conversations';
import { ignoreOldMessages } from './middlewares/ignoreOldMessages';
import { BOT_TOKEN, DADDY, IS_DEBUG } from './consts/const';
import { getCommandRegExp } from './helpers/getCommandRegExp';
import { logChatInfo } from './commands/logChatInfo';
import { getUkrainianTelegramLang } from './commands/getUaTelegramLang';
import { deleteMessage } from './commands/deleteMessage';
import { newChatMemberHandler } from './handlers/newChatMemberHandler';
import { textHandler } from './handlers/textHandler';
import { responseTimeLog } from './middlewares/responseTimeLog';
import { forwardHandler } from './handlers/forwardHandler';
import { botPermissionHandler } from './handlers/botPermissionHandler';
import { banUser } from './commands/banUser';
import { getChatOwner } from './helpers/getChatOwner';
import { prepareStringForMarkdown } from './helpers/prepareStringForMarkdown';
import { muteUser } from './commands/muteUser';
import { isFromAdmin } from './helpers/isFromAdmin';
import { toggleSetting } from './helpers/chatSettings';
import { stickerHandler } from './handlers/stickerHandler';
import { gifHandler } from './handlers/gifHandler';
import { userHandler } from './handlers/userHandler';
import { adminUpdateHandler } from './handlers/adminUpdateHandler';
import { leave } from './commands/leave';
import { botLeaveHandler } from './handlers/botLeaveHandler';
import { addFullNameField } from './middlewares/addFullNameField';
import { botJoinHandler } from './handlers/botJoinHandler';
import { trieCommand } from './commands/trieCommand';
import menu_settings from './UI/menus/bot/settings';
import { addGroupSettings } from './middlewares/addGroupSettings';
import toggleSetting_cmd from './commands/toggleSetting';
import settings_cmd from './commands/settings';
import { askAndSetUserInputTtl } from './UI/conversations/askAndSetUserInputTtl.conversation';
import { askAndSetUserInputThreshold } from './UI/conversations/askAndSetUserInputThreshold.conversation';
import getChatOwnerClickable from './commands/getChatOwnerClickable';

const bot = new Bot<MyContext>(BOT_TOKEN);

// PLUGINS
// Install the session plugin.
bot.use(
  session({
    initial() {
      return {};
    },
  })
);

// Install the conversations plugin.
bot.use(conversations());

bot.use(createConversation(askAndSetUserInputTtl));
bot.use(createConversation(askAndSetUserInputThreshold));

// MIDDLEWARES
if (IS_DEBUG()) {
  bot.use(responseTimeLog);
}

bot.use(menu_settings);
bot.use(ignoreOldMessages);
bot.use(addFullNameField);
bot.use(addGroupSettings);

bot.command(['settings', 'start'], settings_cmd);

const pm = bot.chatType('private');
const gm = bot.chatType(['group', 'supergroup']);

// ignore channel posts
gm.drop(matchFilter('channel_post'));

// COMMANDS
gm.hears(getCommandRegExp('owner'), async (ctx) => {
  getChatOwnerClickable(ctx);
});

pm.hears(getCommandRegExp('leave'), async (ctx) => {
  leave(ctx);
});

gm.hears(getCommandRegExp('chat_info'), async (ctx) =>
  logChatInfo(ctx.msg, ctx.chat)
);

gm.hears(getCommandRegExp('tg'), async (ctx) =>
  getUkrainianTelegramLang(ctx.msg, ctx.chat)
);

gm.hears(getCommandRegExp('fullru'), async (ctx) => {
  ctx.deleteMessage();

  if (!(await isFromAdmin(ctx.msg, ctx.chat, ctx.from))) return;
  const toggledValue = await toggleSetting(ctx.chat.id, 'ru_vocabulary');
  if (toggledValue) {
    ctx.reply('Увімкнено повнословникову перевірку.');
    return;
  }
  ctx.reply('Повнословникову перевірку вимкнено.');
});

gm.hears(getCommandRegExp('hraid'), async (ctx) => {
  if (ctx.chat?.id !== -1001610224897) return; // available only for Поліна і Дрочілки group
  ctx.deleteMessage();

  if (!(await isFromAdmin(ctx.msg, ctx.chat, ctx.from))) return;

  const toggledValue = await toggleSetting(ctx.chat.id, 'raid_mode');
  if (toggledValue) {
    ctx.reply('Увімкнено режим рейду.');
    return;
  }
  ctx.reply('Режим рейду вимкнено.');
});

gm.hears(getCommandRegExp('del'), async (ctx) => {
  if (ctx.chat?.id !== -1001610224897) return; // available only for Поліна і Дрочілки group
  deleteMessage(ctx);
});

gm.hears(getCommandRegExp('ban'), async (ctx) => {
  if (ctx.chat?.id !== -1001610224897) return; // available only for Поліна і Дрочілки group
  await banUser(ctx.msg, ctx.chat, ctx.from);
  ctx.deleteMessage();
});

gm.hears(getCommandRegExp('mute'), async (ctx) => {
  if (ctx.chat?.id !== -1001610224897) return; // available only for Поліна і Дрочілки group
  await muteUser(ctx.msg, ctx.chat, ctx.from);
  ctx.deleteMessage();
});

// SERVICE COMMANDS
gm.hears(getCommandRegExp('memory'), async (ctx) => {
  ctx.reply(
    `The script uses approximately ${
      Math.round((process.memoryUsage().heapUsed / 1024 / 1024) * 100) / 100
    } MB`
  );
  ctx.deleteMessage();
});

gm.hears(getCommandRegExp('trie'), async (ctx) => trieCommand(ctx));

gm.hears(getCommandRegExp('toggle'), async (ctx) => {
  toggleSetting_cmd(ctx);
});

// HANDLERS

gm.on(':left_chat_member:me', async (ctx) => {
  botLeaveHandler(ctx.chat.id);
});

gm.on(':new_chat_members:me', async (ctx) => {
  if (ctx.chatMember?.new_chat_member.status === 'left') return;
  await ctx.reply('Слава Україні!');
  await ctx.reply(
    'За замовчуванням адміністратори чату ігноруються, змінити це та інші налаштування можна в [діалозі з ботом.](tg://resolve?domain=ua_cleaner_bot&start=start)',
    { parse_mode: 'Markdown' }
  );
  botJoinHandler(ctx.chat);

  setTimeout(async () => {
    const BOT_INFO = await botPermissionHandler(ctx.chat);
    const CHAT_OWNER = await getChatOwner(ctx.chat.id);

    bot.api.sendMessage(
      DADDY,
      prepareStringForMarkdown(
        `
        New Chat:

        Title: ${ctx.chat.title}
        @${ctx.chat.type !== 'group' ? ctx.chat.username : '-'}
        ID: ${ctx.chat.id}


        Owner:
        Name: [${CHAT_OWNER?.name}](tg://user?id=${CHAT_OWNER?.id})
        Tag: @${CHAT_OWNER?.username || '-'}
      
      Status: ${BOT_INFO.status || '-'}
      Can delMsg: ${
        BOT_INFO.status == 'administrator' ? BOT_INFO.can_delete_messages : '-'
      }`
      ),
      {
        parse_mode: 'Markdown',
      }
    );
  }, 10000);
});

gm.on('chat_member', async (ctx) => adminUpdateHandler(ctx.chatMember));

gm.on('message:new_chat_members', async (ctx) => newChatMemberHandler(ctx));

// gm.on(':forward_date', async (ctx) => forwardHandler(ctx.msg, ctx.chat));

gm.on([':text', 'edited_message:text', ':caption'], async (ctx) =>
  textHandler(ctx)
);

gm.on(':sticker', async (ctx) => stickerHandler(ctx.msg, ctx.chat, ctx.from));

gm.on(':animation', async (ctx) => gifHandler(ctx.msg, ctx.chat, ctx.from));

gm.on('message', async (ctx) => {
  if (await userHandler(ctx.from, ctx.chat)) ctx.deleteMessage();
});

export { bot };

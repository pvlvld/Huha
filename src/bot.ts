import { Bot, matchFilter } from 'grammy';
import { ignoreOldMessages } from './middlewares/ignoreOldMessages';
import { BOT_TOKEN, IS_DEBUG } from './consts/const';
import { getCommandRegExp } from './helpers/getCommandRegExp';
import { logChatInfo } from './commands/logChatInfo';
import { getUkrainianTelegramLang } from './commands/getUaTelegramLang';
import { sendMenuWithImg } from './commands/sendSocialLinks';
import { deleteMessage } from './commands/deleteMessage';
import { newChatMemberHandler } from './handlers/newChatMemberHandler';
import { textHandler } from './handlers/textHandler';
import { responseTimeLog } from './middlewares/responseTimeLog';
import { MyBot } from './consts/types';
import { forwardHandler } from './handlers/forwardHandler';
import { botPermissionHandler } from './handlers/botPermissionHandler';
import { banUser } from './commands/banUser';
import { getChatOwner } from './helpers/getChatOwner';
import { prepareStringForMarkdown } from './helpers/prepareStringForMarkdown';
import { muteUser } from './commands/muteUser';
import { isFromAdmin } from './helpers/isFromAdmin';
import { privateChatHandler } from './handlers/privateChatHandler';
import { getChatSettingsParam, toggleSetting } from './helpers/chatSettings';
import { stickerHandler } from './handlers/stickerHandler';
import { gifHandler } from './handlers/gifHandler';
import { userHandler } from './handlers/userHandler';
import { adminUpdateHandler } from './handlers/adminUpdateHandler';
import { leave } from './commands/leave';

const bot = new Bot(BOT_TOKEN) as MyBot;
bot.daddy = 100000000;
const pm = bot.chatType('private');
const gm = bot.chatType(['group', 'supergroup']);

// MIDDLEWARES
if (IS_DEBUG()) {
  bot.use(responseTimeLog);
}

bot.use(ignoreOldMessages);

// ignore channel posts
gm.drop(matchFilter('channel_post'));

// COMMANDS

pm.hears(getCommandRegExp('leave'), async (ctx) => {
  leave(ctx);
});

gm.hears(getCommandRegExp('chat_info'), async (ctx) =>
  logChatInfo(ctx.msg, ctx.chat)
);

gm.hears(getCommandRegExp('tg'), async (ctx) =>
  getUkrainianTelegramLang(ctx.msg, ctx.chat)
);

gm.hears(getCommandRegExp('polina_links'), async (ctx) => {
  if (ctx.chat?.id !== -1001610224897) return; // available only for Поліна і Дрочілки group
  sendMenuWithImg(ctx.msg, ctx.chat);
});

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
  ctx.deleteMessage();

  if (!(await isFromAdmin(ctx.msg, ctx.chat, ctx.from))) return;

  const toggledValue = await toggleSetting(ctx.chat.id, 'raid_mode');
  if (toggledValue) {
    ctx.reply('Увімкнено режим рейду.');
    return;
  }
  ctx.reply('Режим рейду вимкнено.');
});

gm.hears(getCommandRegExp('del'), async (ctx) => deleteMessage(ctx));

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

// HANDLERS

gm.on(['message', 'edited_message:text']).filter(
  async (ctx) =>
    !!(
      (await getChatSettingsParam(ctx.chat.id, 'ignore_admins')) &&
      (await isFromAdmin(ctx.msg, ctx.chat, ctx.from))
    ),
  async (ctx) => {}
);

pm.on('message', async (ctx) => privateChatHandler(ctx));

gm.on('chat_member', async (ctx) => adminUpdateHandler(ctx.chatMember));

gm.hears('test', async (ctx) => {
  const test = await bot.api.exportChatInviteLink(ctx.chat.id);

  console.log(test);
});

gm.on(':new_chat_members:me', async (ctx) => {
  ctx.reply('Слава Україні!');

  setTimeout(async () => {
    const BOT_INFO = await botPermissionHandler(ctx.chat);
    const CHAT_OWNER = await getChatOwner(ctx.chat.id);

    bot.api.sendMessage(
      bot.daddy,
      prepareStringForMarkdown(
        `
        New Chat:

        Title: ${ctx.chat.title}
        @${ctx.chat.type !== 'group' ? ctx.chat.username : '-'}
        ID: ${ctx.chat.id}


        Owner:
        Name: [${CHAT_OWNER?.first_name} ${
          CHAT_OWNER?.last_name || ''
        }](tg://user?id=${CHAT_OWNER?.id})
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

gm.on('message:new_chat_members', async (ctx) => newChatMemberHandler(ctx));

gm.on(':forward_date', async (ctx) => forwardHandler(ctx.msg, ctx.chat));

gm.on([':text', 'edited_message:text', ':caption'], async (ctx) =>
  textHandler(ctx)
);

gm.on(':sticker', async (ctx) => stickerHandler(ctx.msg, ctx.chat, ctx.from));

gm.on(':animation', async (ctx) => gifHandler(ctx.msg, ctx.chat, ctx.from));

gm.on('message', async (ctx) => {
  if (await userHandler(ctx.from, ctx.chat)) ctx.deleteMessage();
});

export { bot };

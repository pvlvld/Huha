import type { Context } from 'grammy';
import { bot } from '../bot';
import { getChatMemberStatus } from '../helpers/getChatMemberStatus';
import { getChatOwner } from '../helpers/getChatOwner';
import { prepareStringForMarkdown } from '../helpers/prepareStringForMarkdown';
import { botPermissionHandler } from './botPermissionHandler';

export async function botChatMemberUpdateHandler(ctx: Context) {
  if (!ctx.chat) return;
  const BOT_INFO = await botPermissionHandler(ctx.chat);
  if (!BOT_INFO) return;
  const CHAT_OWNER = await getChatOwner(ctx.chat.id);
  if (!CHAT_OWNER) return;

  if ((await getChatMemberStatus(BOT_INFO)) === 'administrator')
    bot.api.sendMessage(
      bot.daddy,
      prepareStringForMarkdown(
        `
      Permission update:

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
}

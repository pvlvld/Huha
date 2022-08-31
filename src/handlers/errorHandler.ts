import { ApiError } from '@grammyjs/types';
import { Context } from 'grammy';
import { bot } from '../bot';

export function errorHandler(error: ApiError, ctx: Context) {
  if (ctx.chat?.type === 'private') return;

  const errorLogMessage = `${ctx.chat?.title}
  @${ctx.chat?.type !== 'group' ? ctx.chat?.username : '-'}
  ID: ${ctx.chat?.id}${error.error_code}
  ${error.description}`;
  console.log(errorLogMessage);
  bot.api.sendMessage(bot.daddy, errorLogMessage);
}

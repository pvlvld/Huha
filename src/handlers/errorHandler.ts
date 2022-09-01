// @ts-nocheck
import { ApiError } from '@grammyjs/types';
import { Context } from 'grammy';
import { bot } from '../bot';

export async function errorHandler(error: ApiError | string, ctx: Context) {
  let errorLogMessage = getErrorLogMessage(error, ctx);
  if (!errorLogMessage) return;

  console.log(errorLogMessage);
  bot.api.sendMessage(bot.daddy, errorLogMessage);
}

function getErrorLogMessage(error: ApiError | string, ctx: Context) {
  if (ctx.chat?.type === 'private') return;
  let errorLogMessage = '';

  errorLogMessage = `
    ${ctx.chat?.title}
    @${ctx.chat?.type !== 'group' ? ctx.chat?.username : '-'}
    ID: ${ctx.chat?.id}}`;

  errorLogMessage +=
    typeof error === 'string'
      ? `${error}`
      : `Error code: ${error.error_code}\n${error.description}`;

  return errorLogMessage;
}

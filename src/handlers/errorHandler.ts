import { ApiError, Chat } from '@grammyjs/types';
import { bot } from '../bot';
import { botPermissionHandler } from './botPermissionHandler';

export async function errorHandler(error: ApiError | string, chat?: Chat) {
  let errorLogMessage = getErrorLogMessage(error, chat);
  if (!errorLogMessage) return;
  if (chat) {
    botPermissionHandler(chat);
  }
  console.log(errorLogMessage);
  bot.api.sendMessage(bot.daddy, errorLogMessage).catch(() => {});
}

function getErrorLogMessage(error: ApiError | string, chat?: Chat) {
  if (chat && chat?.type === 'private') return;
  let errorLogMessage = '';

  if (chat) {
    errorLogMessage = `
    Chat:
      Title: ${chat?.title}
      @${chat?.type !== 'group' ? chat?.username || '-' : '-'}
      ID: ${chat?.id}
  }\n\n`;
  }

  errorLogMessage +=
    typeof error === 'string'
      ? `Error: ${error}`
      : `Error code: ${error.error_code}\nError: ${error.description}`;

  return errorLogMessage;
}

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
    errorLogMessage = `${chat?.title}
      @${chat?.type !== 'group' ? chat?.username : '-'}
      ID: ${chat?.id}\n`;
  }

  errorLogMessage +=
    typeof error === 'string'
      ? `${error}`
      : `Error code: ${error.error_code}\n${error.description}`;

  return errorLogMessage;
}

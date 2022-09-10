import { Context } from 'grammy';
import { errorHandler } from './errorHandler';

//only in lowercase
//TODO: move to DB
const RESTRICTED_FILE_EXT = ['.exe', '.apk'];

export function fileHandler(ctx: Context) {
  if (ctx.msg?.document?.file_name === undefined) return;
  const currentFileName = ctx.msg.document.file_name.toLowerCase();

  for (let i = 0; i < RESTRICTED_FILE_EXT.length; i++) {
    if (currentFileName?.endsWith(RESTRICTED_FILE_EXT[i])) {
      ctx
        .deleteMessage()
        .catch((err) => errorHandler(err, ctx.chat, fileHandler.name));
      break;
    }
  }
}

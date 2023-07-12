import type { MyGroupContext } from '../types/context';
import { bot } from '../bot';
import { errorHandler } from './errorHandler';
import { IS_DEBUG } from '../consts/const';
import { RU_GIFS } from '../consts/restricted.gifs';
import { isFromAdmin } from '../helpers/isFromAdmin';

export async function gifHandler(ctx: MyGroupContext) {
  const file_unique_id = ctx.msg?.document?.file_unique_id;
  if (!file_unique_id) return false;

  if (!ctx.chat.settings.gif) return false;

  if (ctx.chat.settings.ignore_admins) {
    if (await isFromAdmin(ctx)) return false;
  }

  if (IS_DEBUG()) {
    console.debug(
      `\nGIF ID: ${file_unique_id}\nFromID: ${ctx.from?.id} username: ${
        ctx.from?.username
      }\nRestricted: ${isRestricted(file_unique_id)}`
    );
  }

  if (isRestricted(file_unique_id)) {
    bot.api
      .deleteMessage(ctx.chat.id, ctx.msg?.message_id || -1)
      .catch((err: any) => errorHandler(err, ctx.chat, gifHandler.name));

    console.log(`Restricted GIF\nFrom: ${JSON.stringify(ctx.from)}`);
  }
  return false;
}

function isRestricted(file_unique_id: string) {
  return RU_GIFS.indexOf(file_unique_id) !== -1;
}

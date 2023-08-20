import type { GroupTextContext, MyGroupContext } from '../types/context';
import { bot } from '../bot';
import { errorHandler } from './errorHandler';
import { IS_DEBUG } from '../consts/const';
import { RU_GIFS } from '../consts/restricted.gifs';
import { isFromAdmin } from '../helpers/isFromAdmin';
import DeletedMsgCounter from '../utils/deletedMsgCounter';
import { Filter } from 'grammy';
import restrictMember from '../helpers/restrictMember';

export async function gifHandler(ctx: Filter<MyGroupContext, ':animation'>) {
  const file_unique_id = ctx.msg?.document?.file_unique_id;
  if (!file_unique_id) return;

  if (!ctx.chat.settings.gif) return;

  if (ctx.chat.settings.ignore_admins) {
    if (await isFromAdmin(ctx)) return;
  }

  if (IS_DEBUG()) {
    console.debug(
      `\nGIF ID: ${file_unique_id}\nFromID: ${ctx.from.id} username: ${
        ctx.from?.username
      }\nRestricted: ${isRestricted(file_unique_id)}`
    );
  }

  if (isRestricted(file_unique_id)) {
    //TODO: ignore admins
    restrictMember.settings_based(ctx);

    bot.api
      .deleteMessage(ctx.chat.id, ctx.msg.message_id || -1)
      .catch((err: any) => errorHandler(err, ctx.chat, gifHandler.name));

    DeletedMsgCounter.count_msg();

    console.log(`Restricted GIF\nFrom: ${JSON.stringify(ctx.from)}`);
  }
}

function isRestricted(file_unique_id: string) {
  return RU_GIFS.indexOf(file_unique_id) !== -1;
}

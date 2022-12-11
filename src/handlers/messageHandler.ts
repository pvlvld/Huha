import { Context } from 'grammy';
import { isFromAdmin } from '../helpers/isFromAdmin';
import { isForward } from '../helpers//isForward';
import { stickerHandler } from './stickerHandler';
import { fileHandler } from './fileHandler';
import { forwardHandler } from './forwardHandler';
import { textHandler } from './textHandler';
import { gifHandler } from './gifHandler';
import { userHandler } from './userHandler';

export async function messageHandler(ctx: Context) {
  if (!ctx.msg || !ctx.chat || !ctx.from) return;

  if (ctx.chat?.type === 'private') {
    ctx
      .reply(
        `По всім питанням -> @pvlvld\nОновлення -> @ua_cleaner\nДодати бота в чат -> http://t.me/ua_cleaner_bot?startgroup=botstart\nБот ігнорує адміністраторів з правом на видалення повідомлень.`
      )
      .catch(() => {});
    return;
  }

  if (await userHandler(ctx.from, ctx.chat)) {
    ctx.deleteMessage();
    return;
  }

  if (await isFromAdmin(ctx.msg, ctx.chat, ctx.from)) return;

  if (!isForward(ctx.msg)) {
    if (!!ctx.msg?.text || !!ctx.msg?.caption) {
      textHandler(ctx);
    }
  }

  if (!!ctx.msg?.sticker?.set_name) {
    if (!ctx.from) return;
    stickerHandler(ctx.msg, ctx.chat, ctx.from);
    return;
  }

  if (!!ctx.msg?.animation) {
    if (!ctx.from) return;
    gifHandler(ctx.msg, ctx.chat, ctx.from);
    return;
  }

  if (!!ctx.msg?.document?.file_name) {
    fileHandler(ctx.msg, ctx.chat);
  }

  if (
    ctx.msg?.forward_from_chat?.type !== 'private' &&
    !!ctx.msg?.forward_from_chat?.title
  ) {
    forwardHandler(ctx.msg, ctx.chat);
  }
}

import { Context } from 'grammy';
import { isFromAdmin } from '../helpers/isFromAdmin';
import { stickerHandler } from './stickerHandler';
import { gifHandler } from './gifHandler';
import { userHandler } from './userHandler';

export async function messageHandler(ctx: Context) {
  if (!ctx.msg || !ctx.chat || !ctx.from) return;

  if (await userHandler(ctx.from, ctx.chat)) {
    ctx.deleteMessage();
    return;
  }

  if (await isFromAdmin(ctx.msg, ctx.chat, ctx.from)) return;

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
}

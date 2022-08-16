import { Context } from 'grammy';
import { isAdmin } from '../helpers//isAdmin';
import { isForward } from '../helpers//isForward';
// import { isAllowedChat } from '../helpers/isAllowedChat';
import { stickerHandler } from './stickerHandler';
import { fileHandler } from './fileHandler';
import { forwardHandler } from './forwardHandler';
import { textHandler } from './textHandler';
import { gifHandler } from './gifHandler';
import { newChatMemberHandler } from './newChatMemberHandler';

export async function messageHandler(ctx: Context) {
  if (ctx.chat?.type === 'private') {
    ctx.reply('По всім питанням -> @pvlvld');
    return;
  }
  // if (!(await isAllowedChat(ctx))) return;
  if (await isAdmin(ctx)) return;

  if (!isForward(ctx)) {
    if (!!ctx.msg?.text || !!ctx.msg?.caption) {
      textHandler(ctx);
    }
  }

  if (!!ctx.msg?.sticker?.set_name) {
    stickerHandler(ctx);
    return;
  }

  if (!!ctx.msg?.animation) {
    gifHandler(ctx);
    return;
  }

  if (!!ctx.msg?.document?.file_name) {
    fileHandler(ctx);
  }

  if (
    ctx.msg?.forward_from_chat?.type !== 'private' &&
    !!ctx.msg?.forward_from_chat?.title
  ) {
    forwardHandler(ctx);
  }

  if (!!ctx.msg?.new_chat_members) {
    newChatMemberHandler(ctx);
  }
}

import { Context } from 'grammy';
import { insertMessageTemplate } from '../helpers/insertMessageTemplates';
import { isFromAdmin } from '../helpers/isFromAdmin';
import { sendMessage } from '../helpers/sendMessage';
import { errorHandler } from './errorHandler';

//TODO:
// Move reply to DB
// Use templates in reply

const RAW_REPLY = `В чаті заборонені голосові повідомлення. Ознайомся з %POLINA_RULES%.`;

export async function voiceMsgHandler(ctx: Context) {
  if (ctx.chat?.id !== -1001610224897) return; // available only for Поліна і Дрочілки group
  if (!ctx.msg || !ctx.from) return;
  if (await isFromAdmin(ctx.msg, ctx.chat, ctx.from)) return;
  await sendMessage(
    ctx.msg,
    ctx.chat,
    insertMessageTemplate(RAW_REPLY, ctx)
  ).catch((err) => errorHandler(err, ctx.chat, voiceMsgHandler.name));
  ctx
    .deleteMessage()
    .catch((error) => errorHandler(error, ctx.chat, voiceMsgHandler.name));
}

import { Context } from 'grammy';
import { errorHandler } from '../handlers/errorHandler';
import { sendMessage } from '../helpers/sendMessage';

export async function getUkrainianTelegramLang(ctx: Context) {
  if (!ctx.msg || !ctx.chat) return;
  await sendMessage(
    ctx.msg,
    ctx.chat,
    'Українізувати тг -> t.me/setlanguage/uk',
    false
  ).catch((err) => errorHandler(err, ctx.chat, getUkrainianTelegramLang.name));
  ctx
    .deleteMessage()
    .catch((err) => errorHandler(err, ctx.chat, getUkrainianTelegramLang.name));
}

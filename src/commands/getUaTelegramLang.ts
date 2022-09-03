import { Context } from 'grammy';
import { errorHandler } from '../handlers/errorHandler';
import { sendMessage } from '../helpers/sendMessage';

export async function getUkrainianTelegramLang(ctx: Context) {
  await sendMessage(ctx, 'Українізувати тг -> t.me/setlanguage/uk', false);
  ctx.deleteMessage().catch((err) => errorHandler(err, ctx));
}

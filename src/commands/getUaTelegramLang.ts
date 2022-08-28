import { Context } from 'grammy';
import { sendMessage } from '../helpers/sendMessage';

export async function getUkrainianTelegramLang(ctx: Context) {
  ctx.deleteMessage();
  await sendMessage(ctx, 'Українізувати тг -> t.me/setlanguage/uk', false);
}

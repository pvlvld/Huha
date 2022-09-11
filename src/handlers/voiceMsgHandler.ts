import { Context } from 'grammy';
import { isAdmin } from '../helpers/isAdmin';
import { sendMessage } from '../helpers/sendMessage';
import { errorHandler } from './errorHandler';

//TODO:
// Move reply to DB
// Use templates in reply

const DEFAULT_REPLY = `В чаті заборонені голосові повідомлення. Ознайомся з [правилами чату](https://t.me/c/1610224897/172401).`;

export async function voiceMsgHandler(ctx: Context) {
  // if (ctx.chat?.id !== -1001610224897) return; // available only for Поліна і Дрочілки group
  if (await isAdmin(ctx)) return;
  await sendMessage(ctx, DEFAULT_REPLY).catch((err) =>
    errorHandler(err, ctx.chat, voiceMsgHandler.name)
  );
  ctx
    .deleteMessage()
    .catch((error) => errorHandler(error, ctx.chat, voiceMsgHandler.name));
}

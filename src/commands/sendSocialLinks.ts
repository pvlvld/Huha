import { Context } from 'grammy';
import { DEFAULT_TTL } from '../consts/const';
import { errorHandler } from '../handlers/errorHandler';
import { POLINA_SOCIAL_LINKS } from '../UI/menus/polina/polinaSocialLinks';

const img =
  'AgACAgIAAxkBAAOfYumUMxxEqikyD_76DBc8-2nOaJ0AAsW9MRtca1FLcqFq_YThK4sBAAMCAAN5AAMpBA';

// new InputFile(path.join(__dirname, '../UI/img/img/polina/polina_eye.jpg'))

export async function sendMenuWithImg(ctx: Context) {
  const reply = await ctx.api
    .sendPhoto(Number(ctx.chat?.id), img, {
      reply_markup: POLINA_SOCIAL_LINKS,
      reply_to_message_id: ctx.message?.message_id,
    })
    .catch((err) => errorHandler(err, ctx.chat, sendMenuWithImg.name));
  ctx
    .deleteMessage()
    .catch((err) => errorHandler(err, ctx.chat, sendMenuWithImg.name));
  if (!reply) return;
  setTimeout(() => {
    ctx.api
      .deleteMessage(reply.chat.id, reply.message_id)
      .catch((err) => errorHandler(err, ctx.chat, sendMenuWithImg.name));
  }, DEFAULT_TTL);
}

import { Context } from 'grammy';
import { deleteMessage } from '../helpers/deleteMessage';
import * as fs from 'node:fs/promises';
import path from 'node:path';
import { POLINA_SOCIAL_LINKS } from '../UI/menus/polina/polinaSocialLinks';

// console.log(path.join(__dirname, '../UI/img/-1001610224897/polina_eye.jpg'));
// const imgfs = fs.readFile(
//   path.join(__dirname, '../UI/img/-1001610224897/polina_eye.jpg')
// );

const img =
  'AgACAgIAAxkBAAOfYumUMxxEqikyD_76DBc8-2nOaJ0AAsW9MRtca1FLcqFq_YThK4sBAAMCAAN5AAMpBA';

export async function sendMenuWithImg(ctx: Context) {
  try {
    const reply = await ctx.api.sendPhoto(Number(ctx.chat?.id), img, {
      reply_markup: POLINA_SOCIAL_LINKS,
      reply_to_message_id: ctx.message?.message_id,
    });

    setTimeout(deleteMessage, 60000, reply.chat.id, reply.message_id);
  } catch (error) {
    console.error(error);
  } finally {
    ctx.deleteMessage();
  }
}

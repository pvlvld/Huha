import { Context } from 'grammy';
import { Menu } from '@grammyjs/menu';
import { bot } from '../helpers/bot';
import { deleteMessage } from '../helpers/deleteMessage';

const menu = new Menu('my-menu-identifier')
  .url('Instagram', 'instagram.com/young_and_b1/?hl=ua')
  .url('Twitter', 'twitter.com/drochilka_/?lang=ua')
  .row()
  .url('TikTok', 'tiktok.com/@hochugratisia_2/?lang=ua')
  .url(
    'YouTube',
    'youtube.com/channel/UCZzvzG4dKzPO5tVC8itNDaQ?hl=ua&persist_hl=1'
  );

bot.use(menu);

const img =
  'AgACAgIAAxkBAAOfYumUMxxEqikyD_76DBc8-2nOaJ0AAsW9MRtca1FLcqFq_YThK4sBAAMCAAN5AAMpBA';

export async function sendSocialLinks(ctx: Context) {
  try {
    const reply = await ctx.api.sendPhoto(Number(ctx.chat?.id), img, {
      reply_markup: menu,
      reply_to_message_id: ctx.message?.message_id,
    });

    setTimeout(deleteMessage, 60000, reply.chat.id, reply.message_id);
  } catch (error) {
    console.error(error);
  } finally {
    ctx.deleteMessage();
  }
}

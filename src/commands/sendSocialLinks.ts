import { Context } from 'grammy';
import { Menu } from '@grammyjs/menu';
import { bot } from '../helpers/bot';
import { deleteMessage } from '../helpers/deleteMessage';

const menu = new Menu('my-menu-identifier')
  .url('Instagram', 'instagram.com/young_and_b1/?hl=ua')
  .url('TikTok', 'tiktok.com/@hochugratisia_2/?lang=ua')
  .url('Twitter', 'twitter.com/drochilka_/?lang=ua')
  .url(
    'YouTube',
    'youtube.com/channel/UCZzvzG4dKzPO5tVC8itNDaQ?hl=ua&persist_hl=1'
  );

bot.use(menu);

export async function sendSocialLinks(ctx: Context) {
  const reply = await ctx.api.sendPhoto(
    Number(ctx.chat?.id),
    'AgACAgIAAx0CX86n9AACCmxi0dOBpdZrUNQcV9V2CNdDj9NCjgACXcAxGw3AkUoT3tb-_AIVsgEAAwIAA3kAAykE',
    { reply_markup: menu, reply_to_message_id: ctx.message?.message_id }
  );

  ctx.deleteMessage();

  setTimeout(deleteMessage, 60000, reply.chat.id, reply.message_id);
}

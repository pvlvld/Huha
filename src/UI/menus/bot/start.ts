import { Menu } from '@grammyjs/menu';
import settings from './settings';

export const start = new Menu('start')
  .text('Налаштування', (ctx) => {
    ctx.reply('Налаштування', { reply_markup: settings });
  })
  .row()
  .url('Задонатити <3', 't.me/ua_cleaner/9')
  .row()
  .url('Додати бота в чат', 't.me/ua_cleaner_bot?startgroup');

// start.register(settings);

export default start;

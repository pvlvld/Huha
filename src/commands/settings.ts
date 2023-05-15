import menu_settings from '../UI/menus/bot/settings';
import { MyContext } from '../types/context';

export function settings_cmd(ctx: MyContext) {
  if (ctx.chat?.type === 'private') {
    ctx.reply('🇺🇦', { reply_markup: menu_settings });
    return;
  }
  ctx.reply(
    'Налаштування доступні в [діалозі з ботом.](tg://resolve?domain=ua_cleaner_bot&start=start)',
    {
      parse_mode: 'Markdown',
    }
  );
}

export default settings_cmd;

// TODO: move to DB
import { Menu } from '@grammyjs/menu';

export const POLINA_SOCIAL_LINKS = new Menu('my-menu-identifier')
  .url('Instagram', 'instagram.com/young_and_b1/?hl=ua')
  .url('Twitter', 'twitter.com/drochilka_/?lang=ua')
  .row()
  .url('TikTok', 'tiktok.com/@hochugratisia_2/?lang=ua')
  .url(
    'YouTube',
    'youtube.com/channel/UCZzvzG4dKzPO5tVC8itNDaQ?hl=ua&persist_hl=1'
  );

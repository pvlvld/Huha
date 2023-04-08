import type { Context } from 'grammy';

export async function privateChatHandler(ctx: Context) {
  ctx
    .reply(
      `По всім питанням -> @pvlvld\nОновлення -> @ua_cleaner\nДодати бота в чат -> http://t.me/ua_cleaner_bot?startgroup=botstart\nБот ігнорує адміністраторів з правом на бан та/або видалення повідомлень.`
    )
    .catch(() => {});
}

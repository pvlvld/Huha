import { Menu, MenuRange } from '@grammyjs/menu';
import { getAdminGroups } from '../../../handlers/privateChatHandler';
import {
  getChatSettings,
  getChatSettingsParam,
  toggleSetting,
  updateChatSettingsParam,
} from '../../../helpers/chatSettings';
import * as Settings from '../../../types/settings';
import { DEFAULT_CHAT_SETTINGS } from '../../../consts/defaultChatSettings';
import { type MyContext } from '../../../types/context';

export const menu_settings = new Menu<MyContext>('settings-main')
  .dynamic(async (ctx) => {
    const groups = await getAdminGroups(ctx.from?.id || -1);
    const range = new MenuRange<MyContext>();

    if (Object.keys(groups).length === 0) {
      return range
        .text('Чатів не знайдено')
        .row()
        .text('?', () =>
          ctx.reply(
            'Якщо ви додали бота в групу, впевніться, що він має права адміністратора, а у вас вимкнено режим анонімності.\n\nЯкщо щось не працює, звертайтеся до @pvlvld'
          )
        )
        .row();
    }

    for (const key in groups) {
      range
        .submenu(groups[key], 'settings-filters', () =>
          ctx.editMessageText(`Налаштування: "${groups[key]}"\nid: ${key}`)
        )
        .row();
    }
    return range;
  })
  .url('Задонатити <3', 't.me/ua_cleaner/9')
  .row()
  .url('Додати бота в чат', 't.me/ua_cleaner_bot?startgroup');

const filters = new Menu<MyContext>('settings-filters')
  .submenu('російська', 'settings-russin')
  .row()
  .submenu('Попередження за рос', 'settings-alert')
  .row()
  .submenu('Медіа', 'settings-media')
  .row()
  .submenu('Інше', 'settings-other')
  .row()
  .back('Попереднє меню', (ctx) => ctx.editMessageText('Налаштування'));

const russian = new Menu<MyContext>('settings-russin').dynamic(async (ctx) => {
  const range = new MenuRange<MyContext>();
  if (!ctx.msg?.text) return range.text('Щось пішло не так').row();

  const chat_id = Number(ctx.msg.text.substring(ctx.msg.text.lastIndexOf('-')));
  const group_settings = await getChatSettings(chat_id);

  range
    .text(
      `Видаляти ${getSettingStatusEmoji(group_settings, 'ru_remove')}`,
      async (ctx) => {
        await toggleSetting(chat_id, 'ru_remove');
        ctx.menu.update();
      }
    )
    .row()
    .submenu('Режим фільтру', 'settings-russian-mode')
    .row()
    .submenu('Виключення', 'settings-russian-exceptions')
    .row()
    .back('Попереднє меню');

  return range;
});

const russian_mode = new Menu<MyContext>('settings-russian-mode')
  .dynamic(async (ctx) => {
    const range = new MenuRange<MyContext>();
    if (!ctx.msg?.text) return range.text('Щось пішло не так').row();

    const chat_id = Number(
      ctx.msg.text.substring(ctx.msg.text.lastIndexOf('-'))
    );
    const group_settings = await getChatSettings(chat_id);

    range
      .text(
        `Літери ${getSettingStatusEmoji(group_settings, 'ru_letters')}`,
        async (ctx) => {
          if (group_settings.ru_letters) {
            await updateChatSettingsParam(chat_id, { ru_pattern: false });
            await updateChatSettingsParam(chat_id, { ru_vocabulary: false });
          }

          await toggleSetting(chat_id, 'ru_letters');
          ctx.menu.update();
        }
      )
      .text('?', (ctx) =>
        ctx.reply(
          'Бот видалить повідомлення лише за наявності в ньому російських літер.'
        )
      )
      .row()

      .text(
        `Особливості ${getSettingStatusEmoji(group_settings, 'ru_pattern')}`,
        async (ctx) => {
          if (group_settings.ru_pattern) {
            await updateChatSettingsParam(chat_id, { ru_vocabulary: false });
          } else {
            await updateChatSettingsParam(chat_id, { ru_letters: true });
          }

          await toggleSetting(chat_id, 'ru_pattern');
          ctx.menu.update();
        }
      )
      .text('?', (ctx) =>
        ctx.reply(
          'Бот видалятиме повідомлення з російськими літерами та словами, котрі мають притаманні російській закінчення, деякі слова.'
        )
      )
      .row()

      .text(
        `Словник ${getSettingStatusEmoji(group_settings, 'ru_vocabulary')}`,
        async (ctx) => {
          if (!group_settings.ru_vocabulary) {
            await updateChatSettingsParam(chat_id, { ru_letters: true });
            await updateChatSettingsParam(chat_id, { ru_pattern: true });
          }

          await toggleSetting(chat_id, 'ru_vocabulary');
          ctx.menu.update();
        }
      )
      .text('?', (ctx) =>
        ctx.reply(
          'На додачу до попередніх фільтрів, бот буде перевіряти кожне слово на наявність в російському словнику.'
        )
      )
      .row();

    return range;
  })

  .back('Попереднє меню');

const russian_exceptions = new Menu<MyContext>('settings-russian-exceptions')
  .dynamic(async (ctx) => {
    const range = new MenuRange<MyContext>();
    if (!ctx.msg?.text) return range.text('Щось пішло не так').row();

    const chat_id = Number(
      ctx.msg.text.substring(ctx.msg.text.lastIndexOf('-'))
    );
    const group_settings = await getChatSettings(chat_id);

    range
      .text(
        `Текст в лапках  ${getSettingStatusEmoji(
          group_settings,
          'ignore_quoted'
        )}`,
        async (ctx) => {
          await toggleSetting(chat_id, 'ignore_quoted');
          ctx.menu.update();
        }
      )
      .text('?', (ctx) => {
        ctx.reply('Бот буде ігнорувати текст в лапках (""/«»).');
      })
      .row()
      .text(
        `Українські літери  ${getSettingStatusEmoji(
          group_settings,
          'ignore_ua_letters'
        )}`,
        async (ctx) => {
          await toggleSetting(chat_id, 'ignore_ua_letters');
          ctx.menu.update();
        }
      )
      .text('?', (ctx) => {
        ctx.reply(
          'Якщо в повідомленні є хоча б одна українська літера, воно буде проігноровано.'
        );
      })
      .row()
      .text(
        `Білоруська "Ў"  ${getSettingStatusEmoji(
          group_settings,
          'ignore_bel_letters'
        )}`,
        async (ctx) => {
          await toggleSetting(chat_id, 'ignore_bel_letters');
          ctx.menu.update();
        }
      )
      .text('?', (ctx) => {
        ctx.reply(
          'Якщо в повідомленні є хоча б одна літера "Ў", воно буде проігноровано.'
        );
      })
      .row()
      .text(
        `Прийменники ${getSettingStatusEmoji(
          group_settings,
          'ignore_preposition_if_ua_letters'
        )}`,
        async (ctx) => {
          await toggleSetting(chat_id, 'ignore_preposition_if_ua_letters');
          ctx.menu.update();
        }
      )
      .text('?', (ctx) => {
        ctx.reply(
          'Якщо у повідомленні є російські прийменники: "и / с / к" та українські літери, воно буде проігноровано.'
        );
      })
      .row();

    return range;
  })
  .back('Попереднє меню');

const media = new Menu<MyContext>('settings-media')
  .dynamic(async (ctx) => {
    const range = new MenuRange<MyContext>();
    if (!ctx.msg?.text) return range.text('Щось пішло не так').row();

    const chat_id = Number(
      ctx.msg.text.substring(ctx.msg.text.lastIndexOf('-'))
    );
    const group_settings = await getChatSettings(chat_id);

    range
      .text(
        `Стікерпаки ${getSettingStatusEmoji(group_settings, 'stickers')}`,
        async (ctx) => {
          await toggleSetting(chat_id, 'stickers');
          ctx.menu.update();
        }
      )
      .text('?', (ctx) =>
        ctx.reply(
          'Видалення українофобних та рейдерських стікерпаків зі списку Хухи.'
        )
      )
      .row()

      .text(
        `Гіфки ${getSettingStatusEmoji(group_settings, 'gif')}`,
        async (ctx) => {
          await toggleSetting(chat_id, 'gif');
          ctx.menu.update();
        }
      )
      .text('?', (ctx) =>
        ctx.reply(
          'Видалення українофобних та рейдерських гіфок зі списку Хухи.'
        )
      )
      .row();

    return range;
  })
  .back('Попереднє меню');

const other = new Menu<MyContext>('settings-other')
  .dynamic(async (ctx) => {
    const range = new MenuRange<MyContext>();
    if (!ctx.msg?.text) return range.text('Щось пішло не так').row();

    const chat_id = Number(
      ctx.msg.text.substring(ctx.msg.text.lastIndexOf('-'))
    );
    const group_settings = await getChatSettings(chat_id);

    range
      .text(
        `Ігнорувати адмінів ${getSettingStatusEmoji(
          group_settings,
          'ignore_admins'
        )}`,
        async (ctx) => {
          await toggleSetting(chat_id, 'ignore_admins');
          ctx.menu.update();
        }
      )
      .text('?', (ctx) =>
        ctx.reply(
          "Ігнорування адміністраторів з правом на видалення повідомлень та/або бан учасників.\nПовідомлення від прив'язаного каналу будуть проігноровані в будь-якому випадку."
        )
      )
      .row();

    return range;
  })
  .back('Попереднє меню');

const settings_alert = new Menu<MyContext>('settings-alert')
  .dynamic(async (ctx) => {
    const range = new MenuRange<MyContext>();
    if (!ctx.msg?.text) return range.text('Щось пішло не так').row();

    const chat_id = Number(
      ctx.msg.text.substring(ctx.msg.text.lastIndexOf('-'))
    );
    const group_settings = await getChatSettings(chat_id);

    range
      .text(
        `Надсилати ${getSettingStatusEmoji(group_settings, 'reply_send')}`,
        async (ctx) => {
          if (group_settings.reply_send) {
            await updateChatSettingsParam(chat_id, { reply_remove: true });
            await updateChatSettingsParam(chat_id, {
              reply_ttl: DEFAULT_CHAT_SETTINGS.reply_ttl,
            });
          }

          await toggleSetting(chat_id, 'reply_send');
          ctx.menu.update();
        }
      )
      .text('?', (ctx) =>
        ctx.reply(
          'Бот буде відповідати на повідомлення з російською вказуючи виявлене слово.'
        )
      )
      .row();

    if (group_settings.reply_send) {
      range
        .text(
          `Видаляти ${getSettingStatusEmoji(group_settings, 'reply_remove')}`,
          async (ctx) => {
            if (group_settings.reply_send) {
              await updateChatSettingsParam(chat_id, {
                reply_ttl: DEFAULT_CHAT_SETTINGS.reply_ttl,
              });
            }

            await toggleSetting(chat_id, 'reply_remove');
            ctx.menu.update();
          }
        )
        .text('?', (ctx) =>
          ctx.reply(
            'Бот буде видаляти свої повідомлення з попередженням про російську.'
          )
        )
        .row();

      if (group_settings.reply_remove) {
        range.submenu(`Затримка видалення`, 'settings-alert-ttl').row();
      }
    }

    return range;
  })
  .back('Попереднє меню');

const settings_alert_ttl = new Menu<MyContext>('settings-alert-ttl')
  .dynamic(async (ctx) => {
    const range = new MenuRange<MyContext>();
    if (!ctx.msg?.text) return range.text('Щось пішло не так').row();

    const chat_id = Number(
      ctx.msg.text.substring(ctx.msg.text.lastIndexOf('-'))
    );

    range
      .text(
        `Затримка: ${await getChatSettingsParam(chat_id, 'reply_ttl')} секунд`
      )
      .row()
      .text('Змінити', async (ctx) => {
        await ctx.reply(
          `Надішліть бажану затримку видалення в секундах. Мінімум: 5, максиум: 1800 (30хв)\nid: ${chat_id}`,
          {
            reply_markup: { force_reply: true },
          }
        );
        await ctx.conversation.enter('askAndSetUserInputTtl');
      })
      .row();

    return range;
  })
  .back('Попереднє меню');

function getSettingStatusEmoji(
  settings: Settings.ChatSettings,
  setting: Settings.ChatSettingsOnlyBooleanKeys
) {
  return settings[setting] ? '🟢' : '🔴';
}

menu_settings.register(filters);

filters.register(russian);
filters.register(settings_alert);
filters.register(media);
filters.register(other);

settings_alert.register(settings_alert_ttl);

russian.register(russian_mode);
russian.register(russian_exceptions);

export default menu_settings;

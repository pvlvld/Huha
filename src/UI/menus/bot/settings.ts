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
import getSettingsStatus, {
  STATUS_EMOJI,
} from '../../../helpers/getSettingsStatus';
import resetChatSettings from '../../../helpers/resetChatSettings';

export const menu_settings = new Menu<MyContext>('settings-main')
  .dynamic(async (ctx) => {
    const groups = await getAdminGroups(BigInt(ctx.from?.id || -1));
    const range = new MenuRange<MyContext>();

    if (Object.keys(groups).length === 0) {
      return range
        .text('Чатів не знайдено')
        .row()
        .text('?', () =>
          ctx.reply(
            'Якщо ви додали бота в групу, впевніться, що він має права адміністратора, а у групі присутній як мінімум один адміністратор з правами на видалення повідомдень та бан.\n\nЯкщо щось не працює, звертайтеся до @pvlvld'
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
  .submenu('Попередження', 'settings-alert')
  .row()
  .submenu('Медіа', 'settings-media')
  .row()
  .submenu('Запити на вступ', 'settings-joinRequests')
  .row()
  .submenu('Ігнорування', 'settings-ignore')
  .row()
  .text('Скинути налаштування', (ctx) => {
    if (!ctx.msg?.text) return ctx.reply('Щось пішло не так');

    const chat_id = BigInt(
      ctx.msg.text.substring(ctx.msg.text.lastIndexOf('-'))
    );

    resetChatSettings(BigInt(ctx.from.id), chat_id);
  })
  .row()
  .back('🔙 Назад', (ctx) => ctx.editMessageText('Налаштування'));

const settings_joinRequests = new Menu<MyContext>('settings-joinRequests', {
  autoAnswer: false,
}).dynamic(async (ctx) => {
  const range = new MenuRange<MyContext>();
  if (!ctx.msg?.text) return range.text('Щось пішло не так').row();

  const chat_id = BigInt(ctx.msg.text.substring(ctx.msg.text.lastIndexOf('-')));
  const group_settings = await getChatSettings(chat_id);

  range
    .text(
      `Приймати українську ${getSettingsStatus.emoji(
        group_settings,
        'join_allow_uk'
      )}`,
      async (ctx) => {
        await toggleSetting(chat_id, 'join_allow_uk');
        ctx.menu.update();
      }
    )
    .row()
    .text(
      `Відхиляти російську ${getSettingsStatus.emoji(
        group_settings,
        'join_decline_ru'
      )}`,
      async (ctx) => {
        await toggleSetting(chat_id, 'join_decline_ru');
        ctx.menu.update();
      }
    )
    .row()
    .text(
      `Приймати інші ${getSettingsStatus.emoji(
        group_settings,
        'join_allow_other'
      )}`,
      async (ctx) => {
        await toggleSetting(chat_id, 'join_allow_other');
        ctx.menu.update();
      }
    )
    .row()
    .text('?', async (ctx) => {
      ctx.answerCallbackQuery({
        show_alert: true,
        text: 'Бот буде схвалювати / відхиляти запити на вступ у ваш чат за посиланням залежно від мови застосунку телеграм у користувача.',
      });
    })
    .row()
    .back('🔙 Назад');

  return range;
});

const russian = new Menu<MyContext>('settings-russin').dynamic(async (ctx) => {
  const range = new MenuRange<MyContext>();
  if (!ctx.msg?.text) return range.text('Щось пішло не так').row();

  const chat_id = BigInt(ctx.msg.text.substring(ctx.msg.text.lastIndexOf('-')));
  const group_settings = await getChatSettings(chat_id);

  range
    .text(
      `Видаляти ${getSettingsStatus.emoji(group_settings, 'ru_remove')}`,
      async (ctx) => {
        await toggleSetting(chat_id, 'ru_remove');
        ctx.menu.update();
      }
    )
    .row()
    .submenu('Налаштування фільтру', 'settings-russian-filter')
    .row()
    .submenu('Покарання', 'settings-russian-restriction')
    .row()
    .back('🔙 Назад');

  return range;
});

const settings_russian_restriction = new Menu<MyContext>(
  'settings-russian-restriction'
)
  .dynamic(async (ctx) => {
    const range = new MenuRange<MyContext>();
    if (!ctx.msg?.text) return range.text('Щось пішло не так').row();

    const chat_id = BigInt(
      ctx.msg.text.substring(ctx.msg.text.lastIndexOf('-'))
    );
    const group_settings = await getChatSettings(chat_id);

    range
      .text(
        `Вимкнути ${isSettingStatusEqual(
          group_settings,
          'ru_restrict_type',
          'off'
        )}`,
        async (ctx) => {
          await updateChatSettingsParam(chat_id, {
            ru_restrict_type: 'off',
          });
          ctx.menu.update();
        }
      )
      .row()
      .text(
        `Мут  ${isSettingStatusEqual(
          group_settings,
          'ru_restrict_type',
          'mute'
        )}`,
        async (ctx) => {
          await updateChatSettingsParam(chat_id, {
            ru_restrict_type: 'mute',
          });
          ctx.menu.update();
        }
      )
      .row()
      .text(
        `Бан  ${isSettingStatusEqual(
          group_settings,
          'ru_restrict_type',
          'ban'
        )}`,
        async (ctx) => {
          await updateChatSettingsParam(chat_id, {
            ru_restrict_type: 'ban',
          });
          ctx.menu.update();
        }
      )
      .row()
      .submenu('Термін покарання', 'settings-russian-restriction-time')
      .row();

    return range;
  })
  .back('🔙 Назад');

const settings_russian_restriction_time = new Menu<MyContext>(
  'settings-russian-restriction-time'
)
  .dynamic(async (ctx) => {
    const range = new MenuRange<MyContext>();
    if (!ctx.msg?.text) return range.text('Щось пішло не так').row();

    const chat_id = BigInt(
      ctx.msg.text.substring(ctx.msg.text.lastIndexOf('-'))
    );

    range
      .text(
        `Термін: ${await getChatSettingsParam(
          chat_id,
          'ru_restrict_time'
        )} секунд`
      )
      .row()
      .text('Змінити', async (ctx) => {
        await ctx.reply(
          `Надішліть бажаний термін покарання в секундах.\nЯкщо термін покарання менше 30с або більше року, тоді воно [буде вічним](https://core.telegram.org/bots/api#restrictchatmember).\nid: ${chat_id}`,
          {
            reply_markup: { force_reply: true },
            parse_mode: 'Markdown',
            disable_web_page_preview: true,
          }
        );
        await ctx.conversation.enter('askAndSetUserInputRuRestrictionTime');
      })
      .row();

    return range;
  })
  .back('🔙 Назад');

const russian_filter_mode = new Menu<MyContext>('settings-russian-filter-mode')
  .dynamic(async (ctx) => {
    const range = new MenuRange<MyContext>();
    if (!ctx.msg?.text) return range.text('Щось пішло не так').row();

    const chat_id = BigInt(
      ctx.msg.text.substring(ctx.msg.text.lastIndexOf('-'))
    );
    const group_settings = await getChatSettings(chat_id);

    range
      .text(
        `Літери ${getSettingsStatus.emoji(group_settings, 'ru_letters')}`,
        async (ctx) => {
          if (group_settings.ru_letters) {
            await updateChatSettingsParam(chat_id, {
              ru_vocabulary: false,
              ru_letters: !group_settings.ru_letters,
            });
            ctx.menu.update();
          } else {
            await toggleSetting(chat_id, 'ru_letters');
            ctx.menu.update();
          }
        }
      )
      .text('?', (ctx) =>
        ctx.reply(
          'Бот видалить повідомлення лише за наявності в ньому російських літер.'
        )
      )
      .row()

      .text(
        `Словник ${getSettingsStatus.emoji(group_settings, 'ru_vocabulary')}`,
        async (ctx) => {
          if (!group_settings.ru_vocabulary) {
            await updateChatSettingsParam(chat_id, {
              ru_letters: true,
              ru_vocabulary: true,
            });
            ctx.menu.update();
          } else {
            await updateChatSettingsParam(chat_id, {
              ru_vocabulary: false,
              ru_translit: false,
            });
            ctx.menu.update();
          }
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

  .back('🔙 Назад');

const russian_filter = new Menu<MyContext>('settings-russian-filter')
  .submenu('Режим фільтру', 'settings-russian-filter-mode')
  .row()

  .submenu('Поріг', 'settings-russian-filter-threshold')
  .text('?', async (ctx) => {
    ctx.reply(
      'Поріг кількості / відсотку російських слів в повідомленні для реагування бота.'
    );
  })
  .row()

  .dynamic(async (ctx) => {
    const range = new MenuRange<MyContext>();
    if (!ctx.msg?.text) return range.text('Щось пішло не так').row();

    const chat_id = BigInt(
      ctx.msg.text.substring(ctx.msg.text.lastIndexOf('-'))
    );
    const group_settings = await getChatSettings(chat_id);

    range
      .text(
        `Прийменники ${getSettingsStatus.emoji(
          group_settings,
          'ru_preposition'
        )}`,
        async (ctx) => {
          await toggleSetting(chat_id, 'ru_preposition');
          ctx.menu.update();
        }
      )
      .text('?', async (ctx) =>
        ctx.reply(
          'Бот буде реагувати на російські прийменники: "и", "с" та "к".'
        )
      )
      .row()

      .text(
        `"Хохол" ${getSettingsStatus.emoji(group_settings, 'restrict_hohol')}`,
        async (ctx) => {
          await toggleSetting(chat_id, 'restrict_hohol');
          ctx.menu.update();
        }
      )
      .text('?', async (ctx) =>
        ctx.reply('Бот буде реагувати на похідні від слова "хохол".')
      )
      .row()

      .text(
        `Трансліт ${getSettingsStatus.emoji(group_settings, 'ru_translit')}`,
        async (ctx) => {
          if (!group_settings.ru_vocabulary) {
            ctx.reply('Фцнкція працює лише в режимі переврки по словнику.');
            return;
          }
          await toggleSetting(chat_id, 'ru_translit');
          ctx.menu.update();
        }
      )
      .text('?', async (ctx) =>
        ctx.reply(
          'Бот буде перекладати translit назад в кирилицю та перевіряти його на російську.\nПрацює лише з увімкненою перевіркою по словнику.\n\nПриклад: "kak dela" - "как дела"'
        )
      )
      .row();

    return range;
  })

  .submenu('Виключення', 'settings-russian-filter-exceptions')
  .row()

  .back('🔙 Назад');

const russian_filter_threshold = new Menu<MyContext>(
  'settings-russian-filter-threshold'
)
  .dynamic(async (ctx) => {
    const range = new MenuRange<MyContext>();
    if (!ctx.msg?.text) return range.text('Щось пішло не так').row();

    const chat_id = BigInt(
      ctx.msg.text.substring(ctx.msg.text.lastIndexOf('-'))
    );
    const chat_Settings = await getChatSettings(chat_id);
    const ru_threshold_type = chat_Settings.ru_threshold_type;
    const ru_threshold = chat_Settings.ru_threshold;

    range
      .text(
        `${
          ru_threshold_type === 'number'
            ? `Кількість ${STATUS_EMOJI[1]}/ Відсоток`
            : `Кількість / Відсоток ${STATUS_EMOJI[1]}`
        }`,
        async (ctx) => {
          await updateChatSettingsParam(chat_id, {
            ru_threshold_type:
              ru_threshold_type === 'number' ? 'percent' : 'number',
            // Inversed. If will turned in to the percent then set to 15(%) else to 1(word).
            ru_threshold: ru_threshold_type === 'number' ? 15 : 1,
          });

          ctx.menu.update();
        }
      )
      .row();

    switch (ru_threshold_type) {
      case 'number':
        range
          .text(`1${getStatusEmojiIfEqual(1)}`, async (ctx) => {
            await updateChatSettingsParam(chat_id, { ru_threshold: 1 });
            ctx.menu.update();
          })
          .text(`2${getStatusEmojiIfEqual(2)}`, async (ctx) => {
            await updateChatSettingsParam(chat_id, { ru_threshold: 2 });
            ctx.menu.update();
          })
          .text(`3${getStatusEmojiIfEqual(3)}`, async (ctx) => {
            await updateChatSettingsParam(chat_id, { ru_threshold: 3 });
            ctx.menu.update();
          })
          .text(`4${getStatusEmojiIfEqual(4)}`, async (ctx) => {
            await updateChatSettingsParam(chat_id, { ru_threshold: 4 });
            ctx.menu.update();
          })
          .text(`5${getStatusEmojiIfEqual(5)}`, async (ctx) => {
            await updateChatSettingsParam(chat_id, { ru_threshold: 5 });
            ctx.menu.update();
          })
          .row();
        break;
      case 'percent':
        range
          .text(`Поріг: ${ru_threshold}%`)
          .row()
          .text('Змінити', async (ctx) => {
            await ctx.reply(`Надішліть бажаний відсоток.\nid: ${chat_id}`, {
              reply_markup: { force_reply: true },
            });
            await ctx.conversation.enter('askAndSetUserInputThreshold');
          })
          .row();
        break;
      default:
        break;
    }

    function getStatusEmojiIfEqual(treshold: number) {
      return ru_threshold === treshold ? ' ' + STATUS_EMOJI[1] : '';
    }

    return range;
  })
  .back('🔙 Назад');

const russian_filter_exceptions = new Menu<MyContext>(
  'settings-russian-filter-exceptions'
)
  .dynamic(async (ctx) => {
    const range = new MenuRange<MyContext>();
    if (!ctx.msg?.text) return range.text('Щось пішло не так').row();

    const chat_id = BigInt(
      ctx.msg.text.substring(ctx.msg.text.lastIndexOf('-'))
    );
    const group_settings = await getChatSettings(chat_id);

    range
      .text(
        `Текст в лапках  ${getSettingsStatus.emoji(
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
        `Українські літери  ${getSettingsStatus.emoji(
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
        `Білоруська "Ў"  ${getSettingsStatus.emoji(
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
        `Польські літери"  ${getSettingsStatus.emoji(
          group_settings,
          'ignore_bel_letters'
        )}`,
        async (ctx) => {
          await toggleSetting(chat_id, 'ignore_pol_letters');
          ctx.menu.update();
        }
      )
      .text('?', (ctx) => {
        ctx.reply(
          'Якщо в повідомленні є хоча б одна з літер: "ą, ć, ę, ł, ń, ó, ś, ź, ż", воно буде проігноровано.'
        );
      })
      .row()
      .text(
        `Чеські літери"  ${getSettingsStatus.emoji(
          group_settings,
          'ignore_cze_letters'
        )}`,
        async (ctx) => {
          await toggleSetting(chat_id, 'ignore_bel_letters');
          ctx.menu.update();
        }
      )
      .text('?', (ctx) => {
        ctx.reply(
          'Якщо в повідомленні є хоча б одна з літер: "á, č, ď, é, ě, í, ň, ó, ř, š, ť, ú, ů, ý, ž", воно буде проігноровано.'
        );
      })
      .row()
      .text(
        `Переслане ${getSettingsStatus.emoji(
          group_settings,
          'ignore_forward'
        )}`,
        async (ctx) => {
          await toggleSetting(chat_id, 'ignore_forward');
          ctx.menu.update();
        }
      )
      .text('?', (ctx) => {
        ctx.reply(
          'Ігнорування пересланих повідомлень. Діє як на діалоги, так і на канали.'
        );
      })
      .row()
      .text(
        `Прийменники ${getSettingsStatus.emoji(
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
  .back('🔙 Назад');

const media = new Menu<MyContext>('settings-media')
  .dynamic(async (ctx) => {
    const range = new MenuRange<MyContext>();
    if (!ctx.msg?.text) return range.text('Щось пішло не так').row();

    const chat_id = BigInt(
      ctx.msg.text.substring(ctx.msg.text.lastIndexOf('-'))
    );
    const group_settings = await getChatSettings(chat_id);

    range
      .text(
        `Стікерпаки ${getSettingsStatus.emoji(group_settings, 'stickers')}`,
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
        `Гіфки ${getSettingsStatus.emoji(group_settings, 'gif')}`,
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
      .row()
      .submenu('Покарання', 'settings-media-restriction')
      .row();

    return range;
  })
  .back('🔙 Назад');

const settings_media_restriction = new Menu<MyContext>(
  'settings-media-restriction'
)
  .dynamic(async (ctx) => {
    const range = new MenuRange<MyContext>();
    if (!ctx.msg?.text) return range.text('Щось пішло не так').row();

    const chat_id = BigInt(
      ctx.msg.text.substring(ctx.msg.text.lastIndexOf('-'))
    );
    const group_settings = await getChatSettings(chat_id);

    range
      .text(
        `Вимкнути ${isSettingStatusEqual(
          group_settings,
          'media_restrict_type',
          'off'
        )}`,
        async (ctx) => {
          await updateChatSettingsParam(chat_id, {
            media_restrict_type: 'off',
          });
          ctx.menu.update();
        }
      )
      .row()
      .text(
        `Мут  ${isSettingStatusEqual(
          group_settings,
          'media_restrict_type',
          'mute'
        )}`,
        async (ctx) => {
          await updateChatSettingsParam(chat_id, {
            media_restrict_type: 'mute',
          });
          ctx.menu.update();
        }
      )
      .row()
      .text(
        `Бан  ${isSettingStatusEqual(
          group_settings,
          'media_restrict_type',
          'ban'
        )}`,
        async (ctx) => {
          await updateChatSettingsParam(chat_id, {
            media_restrict_type: 'ban',
          });
          ctx.menu.update();
        }
      )
      .row()
      .submenu('Термін покарання', 'settings-media-restriction-time')
      .row();

    return range;
  })
  .back('🔙 Назад');

const settings_media_restriction_time = new Menu<MyContext>(
  'settings-media-restriction-time'
)
  .dynamic(async (ctx) => {
    const range = new MenuRange<MyContext>();
    if (!ctx.msg?.text) return range.text('Щось пішло не так').row();

    const chat_id = BigInt(
      ctx.msg.text.substring(ctx.msg.text.lastIndexOf('-'))
    );

    range
      .text(
        `Термін: ${await getChatSettingsParam(
          chat_id,
          'media_restrict_time'
        )} секунд`
      )
      .row()
      .text('Змінити', async (ctx) => {
        await ctx.reply(
          `Надішліть бажаний термін покарання в секундах.\nЯкщо термін покарання менше 30с або більше року, тоді воно [буде вічним](https://core.telegram.org/bots/api#restrictchatmember).\nid: ${chat_id}`,
          {
            reply_markup: { force_reply: true },
            parse_mode: 'Markdown',
            disable_web_page_preview: true,
          }
        );
        await ctx.conversation.enter('askAndSetUserInputMediaRestrictionTime');
      })
      .row();

    return range;
  })
  .back('🔙 Назад');

const ignore = new Menu<MyContext>('settings-ignore')
  .dynamic(async (ctx) => {
    const range = new MenuRange<MyContext>();
    if (!ctx.msg?.text) return range.text('Щось пішло не так').row();

    const chat_id = BigInt(
      ctx.msg.text.substring(ctx.msg.text.lastIndexOf('-'))
    );
    const group_settings = await getChatSettings(chat_id);

    range
      .text(
        `Адміністратори ${getSettingsStatus.emoji(
          group_settings,
          'ignore_admins'
        )}`,
        async (ctx) => {
          if (group_settings.ignore_admins && group_settings.ignore_roles) {
            await updateChatSettingsParam(chat_id, {
              ignore_admins: false,
              ignore_roles: false,
            });
            return ctx.menu.update();
          }
          await toggleSetting(chat_id, 'ignore_admins');
          ctx.menu.update();
        }
      )
      .text('?', (ctx) =>
        ctx.reply(
          "Ігнорування адміністраторів з правом на видалення повідомлень та бан учасників.\nПовідомлення від прив'язаного каналу будуть проігноровані в будь-якому випадку."
        )
      )
      .row()

      .text(
        `Ролі ${getSettingsStatus.emoji(group_settings, 'ignore_roles')}`,
        async (ctx) => {
          if (!group_settings.ignore_admins && !group_settings.ignore_roles) {
            await updateChatSettingsParam(chat_id, {
              ignore_admins: true,
              ignore_roles: true,
            });
            return ctx.menu.update();
          }
          await toggleSetting(chat_id, 'ignore_roles');
          ctx.menu.update();
        }
      )
      .text('?', (ctx) =>
        ctx.reply(
          'Ігнорування всіх адміністраторів (ролей) з будь-якими правами.'
        )
      )
      .row();

    return range;
  })
  .back('🔙 Назад');

const settings_alert = new Menu<MyContext>('settings-alert')
  .dynamic(async (ctx) => {
    const range = new MenuRange<MyContext>();
    if (!ctx.msg?.text) return range.text('Щось пішло не так').row();

    const chat_id = BigInt(
      ctx.msg.text.substring(ctx.msg.text.lastIndexOf('-'))
    );
    const group_settings = await getChatSettings(chat_id);

    range
      .text(
        `Надсилати ${getSettingsStatus.emoji(group_settings, 'reply_send')}`,
        async (ctx) => {
          if (group_settings.reply_send) {
            // Set to default if turned off
            await updateChatSettingsParam(chat_id, {
              reply_send: !group_settings.reply_send,
              reply_remove: DEFAULT_CHAT_SETTINGS.reply_remove,
              reply_ttl: DEFAULT_CHAT_SETTINGS.reply_ttl,
            });
            ctx.menu.update();
          } else {
            await toggleSetting(chat_id, 'reply_send');
            ctx.menu.update();
          }
        }
      )
      .text('?', (ctx) =>
        ctx.reply(
          'Бот буде відповідати на повідомлення з російською вказуючи до 5 виявлених слів'
        )
      )
      .row();

    if (group_settings.reply_send) {
      range
        .text(
          `Видаляти ${getSettingsStatus.emoji(group_settings, 'reply_remove')}`,
          async (ctx) => {
            if (group_settings.reply_send) {
              // Set to default reply_ttl if turn off
              await updateChatSettingsParam(chat_id, {
                reply_remove: !group_settings.reply_remove,
                reply_ttl: DEFAULT_CHAT_SETTINGS.reply_ttl,
              });
              ctx.menu.update();
            } else {
              await toggleSetting(chat_id, 'reply_remove');
              ctx.menu.update();
            }
          }
        )
        .text('?', (ctx) =>
          ctx.reply(
            'Бот буде видаляти свої повідомлення з попередженням про російську.'
          )
        )
        .row()
        .submenu('Повідомлення', 'settings-alert-messages')
        .row();

      if (group_settings.reply_remove) {
        range.submenu(`Затримка видалення`, 'settings-alert-ttl').row();
      }
    }

    return range;
  })
  .back('🔙 Назад');

const settings_alert_ttl = new Menu<MyContext>('settings-alert-ttl')
  .dynamic(async (ctx) => {
    const range = new MenuRange<MyContext>();
    if (!ctx.msg?.text) return range.text('Щось пішло не так').row();

    const chat_id = BigInt(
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
  .back('🔙 Назад');

export const settings_alert_messages = new Menu<MyContext>(
  'settings-alert-messages'
).dynamic(async (ctx) => {
  const range = new MenuRange<MyContext>();
  if (!ctx.msg?.text) return range.text('Щось пішло не так').row();

  let chat_id: bigint = 0n;
  try {
    chat_id = BigInt(ctx.msg.text.substring(ctx.msg.text.lastIndexOf('-')));
  } catch (e) {}
  if (!chat_id) return;

  const group_settings = await getChatSettings(chat_id);

  const prompt = `Надішліть нову відповідь.
          Максимальна довжина: ${group_settings.reply_max_length}.
          Максимальна кількість: ${group_settings.reply_max_amount}
          \nid: ${chat_id}`;

  if (group_settings.reply_msg.length === 1) {
    range
      .text(group_settings.reply_msg[0], (ctx) => {
        ctx.reply(group_settings.reply_msg[0], { parse_mode: 'Markdown' });
      })
      .row()
      .text('➕', async (ctx) => {
        await ctx.reply(prompt, {
          reply_markup: { force_reply: true },
        });

        await ctx.conversation.enter('askAndSetUserInputReply');
      })
      .row();
  } else if (
    group_settings.reply_msg.length < group_settings.reply_max_length
  ) {
    group_settings.reply_msg.forEach((msg) => {
      range
        .text(msg, (ctx) => {
          ctx.reply(
            group_settings.reply_msg[
              Number(
                ctx.callbackQuery?.data?.charAt(
                  ctx.callbackQuery?.data?.indexOf('/') + 1
                )
              )
            ]
          );
        })
        .text('🗑', async (ctx) => {
          await removeReply(
            chat_id,
            Number(
              ctx.callbackQuery?.data?.charAt(
                ctx.callbackQuery?.data?.indexOf('/') + 1
              )
            )
          );
          ctx.menu.update();
        })
        .row();
    });
    range
      .text('➕', async (ctx) => {
        await ctx.reply(prompt, {
          reply_markup: { force_reply: true },
        });

        await ctx.conversation.enter('askAndSetUserInputReply', {
          overwrite: true,
        });
      })
      .row();
  }

  range.back('🔙 Назад');
  return range;
});

async function removeReply(chat_id: bigint, index: number) {
  const group_settings = await getChatSettings(chat_id);

  if (group_settings.reply_msg.length <= 1) return;

  group_settings.reply_msg.splice(index, 1);

  await updateChatSettingsParam(chat_id, {
    reply_msg: group_settings.reply_msg,
  });
}

function isSettingStatusEqual(
  settings: Settings.ChatSettings,
  param: Settings.ChatSettingsKeys,
  equal: string | boolean
) {
  return settings[param] === equal ? STATUS_EMOJI[1] : STATUS_EMOJI[0];
}

menu_settings.register(filters);

filters.register(russian);
filters.register(settings_alert);
filters.register(media);
filters.register(settings_joinRequests);
filters.register(ignore);

media.register(settings_media_restriction);

settings_media_restriction.register(settings_media_restriction_time);

settings_alert.register(settings_alert_ttl);
settings_alert.register(settings_alert_messages);

russian.register(russian_filter);
russian.register(settings_russian_restriction);

settings_russian_restriction.register(settings_russian_restriction_time);

russian_filter.register(russian_filter_mode);
russian_filter.register(russian_filter_threshold);
russian_filter.register(russian_filter_exceptions);

export default menu_settings;

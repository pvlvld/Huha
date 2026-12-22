import { Menu, MenuRange } from "@grammyjs/menu";
import {
    getAdminGroups,
    hasGroupsWithoutRights,
    NO_SETTINGS_RIGHTS,
    verifyGroupAdmin,
} from "../../../helpers/settingsAccess";
import { type MyContext } from "../../../core/context";
import settings_filters from "./settings-filters";
import settings_joinRequests from "./settings-joinRequests";
import settings_ru from "./settings-ru";
import settings_ru_filter from "./settings-ru-filter";

import settings_ru_restriction from "./settings-ru-restriction";
import settings_ru_filter_mode from "./settings-ru-filter-mode";
import settings_ru_filter_threshold from "./settings-ru-filter-threshold";
import settings_ru_filter_exceptions from "./settings-ru-filter-exceptions";
import settings_ru_restriction_time from "./settings-ru-restriction-time";
import settings_media from "./settings-media";
import settings_media_restrictions from "./settings-media-restrictions";
import settings_media_restrictions_time from "./settings-media-restrictions-time";
import settings_ignore from "./settings-ignore";
import settings_alert from "./settings-alert";
import settings_alert_ttl from "./settings-alert-ttl";
import settings_alert_messages from "./settings-alert-messages";
import settings_copy from "./settings-copy";
import getBotPermissions from "../../../helpers/getBotPermissions";
import settings_slow_mode from "./settings-slow-mode";
import settings_cas from "./settings-cas";
import config from "../../../config";

export const menu_settings = new Menu<MyContext>("settings-main", {
    autoAnswer: false,
})
    .dynamic(async (ctx) => {
        const groups = await getAdminGroups(BigInt(ctx.from?.id || -1));
        const range = new MenuRange<MyContext>();
        const hidden = await hasGroupsWithoutRights(BigInt(ctx.from?.id || -1));
        const addHiddenHint = () => {
            if (!hidden) return range;
            return range
                .text("Не бачите чат?", () =>
                    ctx.answerCallbackQuery({ show_alert: true, text: NO_SETTINGS_RIGHTS }),
                )
                .row();
        };

        if (Object.keys(groups).length === 0) {
            range
                .text("Чатів не знайдено")
                .row()
                .text("?", () =>
                    ctx.answerCallbackQuery({
                        show_alert: true,
                        text:
                            "Якщо ви додали бота в чат, впевніться, що він має права адміністратора, а у вас є права на видалення повідомлень, обмеження учасників та вимкнена анонімність." +
                            (config.AUTHOR_USERNAME
                                ? `\n\nЯкщо не працює, звертайтеся до @${config.AUTHOR_USERNAME}`
                                : ""),
                    }),
                )
                .row();
            return addHiddenHint();
        }

        for (const key in groups) {
            range
                .text(groups[key], async (ctx) => {
                    const refusal = await verifyGroupAdmin(
                        ctx.api,
                        Number(ctx.from?.id || -1),
                        Number(key),
                    );
                    if (refusal) {
                        ctx.answerCallbackQuery({
                            text: refusal,
                            show_alert: true,
                        }).catch(() => {});
                        ctx.menu.update();
                        return;
                    }
                    if (
                        (await getBotPermissions(ctx.api, ctx.me.id, BigInt(key))).can_manage_chat
                    ) {
                        await ctx.editMessageText(`Налаштування: "${groups[key]}"\nid: ${key}`);
                        ctx.menu.nav("settings-filters");
                    } else {
                        ctx.answerCallbackQuery({
                            text: "Бот має бути адміністратором.\nДля роботи всіх функцій потрібні права на видалення повідомлень, обмеження та додавання учасників.",
                            show_alert: true,
                        });
                    }
                })
                .row();
        }
        return addHiddenHint();
    })
    .url("Задонатити <3", "t.me/ua_cleaner/9")
    .row()
    .url("Додати бота в чат", (ctx) => `t.me/${ctx.me.username}?startgroup`);

menu_settings.register(settings_filters);

settings_filters.register(settings_ru);
settings_filters.register(settings_alert);
settings_filters.register(settings_media);
settings_filters.register(settings_joinRequests);
settings_filters.register(settings_ignore);
settings_filters.register(settings_copy);
settings_filters.register(settings_slow_mode);
settings_filters.register(settings_cas);

settings_media.register(settings_media_restrictions);

settings_media_restrictions.register(settings_media_restrictions_time);

settings_alert.register(settings_alert_ttl);
settings_alert.register(settings_alert_messages);

settings_ru.register(settings_ru_filter);
settings_ru.register(settings_ru_restriction);

settings_ru_restriction.register(settings_ru_restriction_time);

settings_ru_filter.register(settings_ru_filter_mode);
settings_ru_filter.register(settings_ru_filter_threshold);
settings_ru_filter.register(settings_ru_filter_exceptions);

export default menu_settings;

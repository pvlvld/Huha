import { Menu, MenuRange } from "@grammyjs/menu";
import { MyContext } from "../../../core/context";
import {
    getChatSettings,
    toggleSetting,
    updateChatSettingsParam,
} from "../../../helpers/chatSettings";
import { getSettingsStatus } from "./utils";
import { DEFAULT_CHAT_SETTINGS } from "../../../consts/defaultChatSettings";

const settings_alert = new Menu<MyContext>("settings-alert", {
    autoAnswer: false,
})
    .dynamic(async (ctx) => {
        const range = new MenuRange<MyContext>();
        if (!ctx.msg?.text) return range.text("Щось пішло не так").row();

        const chat_id = BigInt(ctx.msg.text.substring(ctx.msg.text.lastIndexOf("-")));
        const group_settings = await getChatSettings(ctx.api, chat_id);

        range
            .text(
                `Надсилати ${getSettingsStatus.emoji(group_settings, "reply_send")}`,
                async (ctx) => {
                    if (group_settings.reply_send) {
                        // Set to default if turned off
                        await updateChatSettingsParam(
                            ctx.api,
                            chat_id,
                            {
                                reply_send: !group_settings.reply_send,
                                reply_remove: DEFAULT_CHAT_SETTINGS.reply_remove,
                                reply_ttl: DEFAULT_CHAT_SETTINGS.reply_ttl,
                            },
                            BigInt(ctx.from.id),
                        );
                        ctx.menu.update();
                    } else {
                        await toggleSetting(ctx.api, chat_id, "reply_send", BigInt(ctx.from.id));
                        ctx.menu.update();
                    }
                },
            )
            .text("?", (ctx) =>
                ctx.answerCallbackQuery({
                    show_alert: true,
                    text: "Бот буде відповідати на повідомлення з російською вказуючи до 5 виявлених слів",
                }),
            )
            .row();

        if (group_settings.reply_send) {
            range
                .text(
                    `Видаляти ${getSettingsStatus.emoji(group_settings, "reply_remove")}`,
                    async (ctx) => {
                        if (group_settings.reply_send) {
                            // Set to default reply_ttl if turn off
                            await updateChatSettingsParam(
                                ctx.api,
                                chat_id,
                                {
                                    reply_remove: !group_settings.reply_remove,
                                    reply_ttl: DEFAULT_CHAT_SETTINGS.reply_ttl,
                                },
                                BigInt(ctx.from.id),
                            );
                            ctx.menu.update();
                        } else {
                            await toggleSetting(
                                ctx.api,
                                chat_id,
                                "reply_remove",
                                BigInt(ctx.from.id),
                            );
                            ctx.menu.update();
                        }
                    },
                )
                .text("?", (ctx) =>
                    ctx.answerCallbackQuery({
                        show_alert: true,
                        text: "Бот буде видаляти свої повідомлення з попередженням про російську.",
                    }),
                )
                .row()
                .text(
                    `Кнопки модерації ${getSettingsStatus.emoji(
                        group_settings,
                        "moderation_buttons",
                    )}`,
                    async (ctx) => {
                        await toggleSetting(
                            ctx.api,
                            chat_id,
                            "moderation_buttons",
                            BigInt(ctx.from.id),
                        );
                        ctx.menu.update();
                    },
                )
                .text("?", (ctx) =>
                    ctx.answerCallbackQuery({
                        show_alert: true,
                        text: 'Додавання кнопок "Бан" та "Видалити" під попередженнями.',
                    }),
                )
                .row()
                .submenu("Повідомлення", "settings-alert-messages")
                .row();

            if (group_settings.reply_remove) {
                range.submenu(`Затримка видалення`, "settings-alert-ttl").row();
            }
        }

        return range;
    })
    .back("🔙 Назад");

export default settings_alert;

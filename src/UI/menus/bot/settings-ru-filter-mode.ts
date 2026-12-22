import { Menu, MenuRange } from "@grammyjs/menu";
import {
    getChatSettings,
    toggleSetting,
    updateChatSettingsParam,
} from "../../../helpers/chatSettings";
import { MyContext } from "../../../core/context";
import { getSettingsStatus } from "./utils";

const settings_ru_filter_mode = new Menu<MyContext>("settings-ru-filter-mode", {
    autoAnswer: false,
})
    .dynamic(async (ctx) => {
        const range = new MenuRange<MyContext>();
        if (!ctx.msg?.text) return range.text("Щось пішло не так").row();

        const chat_id = BigInt(ctx.msg.text.substring(ctx.msg.text.lastIndexOf("-")));
        const group_settings = await getChatSettings(ctx.api, chat_id);

        range
            .text(
                `Літери ${getSettingsStatus.emoji(group_settings, "ru_letters")}`,
                async (ctx) => {
                    if (group_settings.ru_letters) {
                        await updateChatSettingsParam(
                            ctx.api,
                            chat_id,
                            {
                                ru_vocabulary: false,
                                ru_letters: !group_settings.ru_letters,
                                ru_translit: false,
                            },
                            BigInt(ctx.from.id),
                        );
                        ctx.menu.update();
                    } else {
                        await toggleSetting(ctx.api, chat_id, "ru_letters", BigInt(ctx.from.id));
                        ctx.menu.update();
                    }
                },
            )
            .text("?", (ctx) =>
                ctx.answerCallbackQuery({
                    show_alert: true,
                    text: "Бот видалить повідомлення лише за наявності в ньому російських літер.",
                }),
            )
            .row()

            .text(
                `Словник ${getSettingsStatus.emoji(group_settings, "ru_vocabulary")}`,
                async (ctx) => {
                    if (!group_settings.ru_vocabulary) {
                        await updateChatSettingsParam(
                            ctx.api,
                            chat_id,
                            {
                                ru_letters: true,
                                ru_vocabulary: true,
                            },
                            BigInt(ctx.from.id),
                        );
                        ctx.menu.update();
                    } else {
                        await updateChatSettingsParam(
                            ctx.api,
                            chat_id,
                            {
                                ru_vocabulary: false,
                                ru_translit: false,
                            },
                            BigInt(ctx.from.id),
                        );
                        ctx.menu.update();
                    }
                },
            )
            .text("?", (ctx) =>
                ctx.answerCallbackQuery({
                    show_alert: true,
                    text: "На додачу до попередніх фільтрів, бот буде перевіряти кожне слово на наявність в російському словнику.",
                }),
            )
            .row();

        return range;
    })

    .back("🔙 Назад");

export default settings_ru_filter_mode;

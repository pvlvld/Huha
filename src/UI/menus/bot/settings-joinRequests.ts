import { Menu, MenuRange } from "@grammyjs/menu";
import { MyContext } from "../../../core/context";
import { getChatSettings, toggleSetting } from "../../../helpers/chatSettings";
import { getSettingsStatus, sendUserErrorIfBotHasNoPermForSetting } from "./utils";

const settings_joinRequests = new Menu<MyContext>("settings-joinRequests", {
    autoAnswer: false,
}).dynamic(async (ctx) => {
    const range = new MenuRange<MyContext>();
    if (!ctx.msg?.text) return range.text("Щось пішло не так").row();

    const chat_id = BigInt(ctx.msg.text.substring(ctx.msg.text.lastIndexOf("-")));
    const group_settings = await getChatSettings(ctx.api, chat_id);

    range
        .text(
            `Приймати українську ${getSettingsStatus.emoji(group_settings, "join_allow_uk")}`,
            async (ctx) => {
                if (await sendUserErrorIfBotHasNoPermForSetting(ctx, chat_id, "join_allow_uk")) {
                    if (group_settings.join_allow_uk) {
                        await toggleSetting(ctx.api, chat_id, "join_allow_uk", BigInt(ctx.from.id));
                        ctx.menu.update();
                    }
                } else {
                    await toggleSetting(ctx.api, chat_id, "join_allow_uk", BigInt(ctx.from.id));
                    ctx.menu.update();
                }
            },
        )
        .row()
        .text(
            `Відхиляти російську ${getSettingsStatus.emoji(group_settings, "join_decline_ru")}`,
            async (ctx) => {
                if (await sendUserErrorIfBotHasNoPermForSetting(ctx, chat_id, "join_decline_ru")) {
                    if (group_settings.join_decline_ru) {
                        await toggleSetting(
                            ctx.api,
                            chat_id,
                            "join_decline_ru",
                            BigInt(ctx.from.id),
                        );
                        ctx.menu.update();
                    }
                } else {
                    await toggleSetting(ctx.api, chat_id, "join_decline_ru", BigInt(ctx.from.id));
                    ctx.menu.update();
                }
            },
        )
        .row()
        .text(
            `Приймати інші ${getSettingsStatus.emoji(group_settings, "join_allow_other")}`,
            async (ctx) => {
                if (await sendUserErrorIfBotHasNoPermForSetting(ctx, chat_id, "join_allow_other")) {
                    if (group_settings.join_allow_other) {
                        await toggleSetting(
                            ctx.api,
                            chat_id,
                            "join_allow_other",
                            BigInt(ctx.from.id),
                        );
                        ctx.menu.update();
                    }
                } else {
                    await toggleSetting(ctx.api, chat_id, "join_allow_other", BigInt(ctx.from.id));
                    ctx.menu.update();
                }
            },
        )
        .row()
        .text("?", async (ctx) => {
            ctx.answerCallbackQuery({
                show_alert: true,
                text: "Бот буде схвалювати / відхиляти запити на вступ у ваш чат за посиланням залежно від мови застосунку телеграм у користувача.",
            });
        })
        .row()
        .back("🔙 Назад");

    return range;
});

export default settings_joinRequests;

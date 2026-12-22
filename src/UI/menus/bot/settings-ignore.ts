import { Menu, MenuRange } from "@grammyjs/menu";
import { MyContext } from "../../../core/context";
import {
    getChatSettings,
    toggleSetting,
    updateChatSettingsParam,
} from "../../../helpers/chatSettings";
import { getSettingsStatus } from "./utils";

const settings_ignore = new Menu<MyContext>("settings-ignore", {
    autoAnswer: false,
})
    .dynamic(async (ctx) => {
        const range = new MenuRange<MyContext>();
        if (!ctx.msg?.text) return range.text("Щось пішло не так").row();

        const chat_id = BigInt(ctx.msg.text.substring(ctx.msg.text.lastIndexOf("-")));
        const group_settings = await getChatSettings(ctx.api, chat_id);

        range
            .text(
                `Адміністратори ${getSettingsStatus.emoji(group_settings, "ignore_admins")}`,
                async (ctx) => {
                    if (group_settings.ignore_admins && group_settings.ignore_roles) {
                        await updateChatSettingsParam(
                            ctx.api,
                            chat_id,
                            {
                                ignore_admins: false,
                                ignore_roles: false,
                            },
                            BigInt(ctx.from.id),
                        );
                        return ctx.menu.update();
                    }
                    await toggleSetting(ctx.api, chat_id, "ignore_admins", BigInt(ctx.from.id));
                    ctx.menu.update();
                },
            )
            .text("?", (ctx) =>
                ctx.answerCallbackQuery({
                    show_alert: true,
                    text: "Ігнорування адміністраторів з правом на видалення повідомлень та бан учасників.\nПовідомлення від прив'язаного каналу будуть проігноровані в будь-якому випадку.",
                }),
            )
            .row()

            .text(
                `Ролі ${getSettingsStatus.emoji(group_settings, "ignore_roles")}`,
                async (ctx) => {
                    if (!group_settings.ignore_admins && !group_settings.ignore_roles) {
                        await updateChatSettingsParam(
                            ctx.api,
                            chat_id,
                            {
                                ignore_admins: true,
                                ignore_roles: true,
                            },
                            BigInt(ctx.from.id),
                        );
                        return ctx.menu.update();
                    }
                    await toggleSetting(ctx.api, chat_id, "ignore_roles", BigInt(ctx.from.id));
                    ctx.menu.update();
                },
            )
            .text("?", (ctx) =>
                ctx.answerCallbackQuery({
                    show_alert: true,
                    text: "Ігнорування всіх адміністраторів (ролей) з будь-якими правами.",
                }),
            )
            .row();

        return range;
    })
    .back("🔙 Назад");

export default settings_ignore;

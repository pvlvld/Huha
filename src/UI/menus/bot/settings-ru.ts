import { Menu, MenuRange } from "@grammyjs/menu";
import { MyContext } from "../../../core/context";
import { getChatSettings, toggleSetting } from "../../../helpers/chatSettings";
import { getSettingsStatus, sendUserErrorIfBotHasNoPermForSetting } from "./utils";

const settings_ru = new Menu<MyContext>("settings-ru", {
    autoAnswer: false,
}).dynamic(async (ctx) => {
    const range = new MenuRange<MyContext>();
    if (!ctx.msg?.text) return range.text("Щось пішло не так").row();

    const chat_id = BigInt(ctx.msg.text.substring(ctx.msg.text.lastIndexOf("-")));
    const group_settings = await getChatSettings(ctx.api, chat_id);

    range
        .text(`Видаляти ${getSettingsStatus.emoji(group_settings, "ru_remove")}`, async (ctx) => {
            if (!group_settings.ru_remove) {
                const hasNoPermission = await sendUserErrorIfBotHasNoPermForSetting(
                    ctx,
                    chat_id,
                    "ru_remove",
                );
                if (hasNoPermission) return;
            }

            await toggleSetting(ctx.api, chat_id, "ru_remove", BigInt(ctx.from.id));
            ctx.menu.update();
        })
        .row()
        .submenu("Налаштування фільтру", "settings-ru-filter")
        .row()
        .submenu("Покарання", "settings-ru-restriction")
        .row()
        .back("🔙 Назад");

    return range;
});

export default settings_ru;

import { Menu, MenuRange } from "@grammyjs/menu";
import { MyContext } from "../../../core/context";
import { getChatSettings, toggleSetting } from "../../../helpers/chatSettings";
import { getSettingsStatus } from "./utils";

const settings_media = new Menu<MyContext>("settings-media", {
    autoAnswer: false,
})
    .dynamic(async (ctx) => {
        const range = new MenuRange<MyContext>();
        if (!ctx.msg?.text) return range.text("Щось пішло не так").row();

        const chat_id = BigInt(ctx.msg.text.substring(ctx.msg.text.lastIndexOf("-")));
        const group_settings = await getChatSettings(ctx.api, chat_id);

        range
            .text(
                `Стікерпаки ${getSettingsStatus.emoji(group_settings, "stickers")}`,
                async (ctx) => {
                    await toggleSetting(ctx.api, chat_id, "stickers", BigInt(ctx.from.id));
                    ctx.menu.update();
                },
            )
            .text("?", (ctx) =>
                ctx.answerCallbackQuery({
                    show_alert: true,
                    text: "Видалення українофобних та рейдерських стікерпаків зі списку Хухи.",
                }),
            )
            .row()

            .text(`Гіфки ${getSettingsStatus.emoji(group_settings, "gif")}`, async (ctx) => {
                await toggleSetting(ctx.api, chat_id, "gif", BigInt(ctx.from.id));
                ctx.menu.update();
            })
            .text("?", (ctx) =>
                ctx.answerCallbackQuery({
                    show_alert: true,
                    text: "Видалення українофобних та рейдерських гіфок зі списку Хухи.",
                }),
            )
            .row()
            .submenu("Покарання", "settings-media-restriction")
            .row();

        return range;
    })
    .back("🔙 Назад");

export default settings_media;

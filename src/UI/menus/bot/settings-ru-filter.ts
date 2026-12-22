import { Menu, MenuRange } from "@grammyjs/menu";
import { MyContext } from "../../../core/context";
import { getChatSettings, toggleSetting } from "../../../helpers/chatSettings";
import { getSettingsStatus } from "./utils";

const settings_ru_filter = new Menu<MyContext>("settings-ru-filter", {
    autoAnswer: false,
})
    .submenu("Режим фільтру", "settings-ru-filter-mode")
    .row()

    .submenu("Поріг", "settings-ru-filter-threshold")
    .text("?", async (ctx) => {
        ctx.answerCallbackQuery({
            show_alert: true,
            text: "Поріг кількості / відсотку російських слів в повідомленні для реагування бота.",
        });
    })
    .row()

    .dynamic(async (ctx) => {
        const range = new MenuRange<MyContext>();
        if (!ctx.msg?.text) return range.text("Щось пішло не так").row();

        const chat_id = BigInt(ctx.msg.text.substring(ctx.msg.text.lastIndexOf("-")));
        const group_settings = await getChatSettings(ctx.api, chat_id);

        range
            .text(
                `Прийменники ${getSettingsStatus.emoji(group_settings, "ru_preposition")}`,
                async (ctx) => {
                    await toggleSetting(ctx.api, chat_id, "ru_preposition", BigInt(ctx.from.id));
                    ctx.menu.update();
                },
            )
            .text("?", async (ctx) =>
                ctx.answerCallbackQuery({
                    show_alert: true,
                    text: 'Бот буде реагувати на російські прийменники: "и", "с" та "к".',
                }),
            )
            .row()

            .text(
                `"Хохол" ${getSettingsStatus.emoji(group_settings, "restrict_hohol")}`,
                async (ctx) => {
                    await toggleSetting(ctx.api, chat_id, "restrict_hohol", BigInt(ctx.from.id));
                    ctx.menu.update();
                },
            )
            .text("?", async (ctx) =>
                ctx.answerCallbackQuery({
                    show_alert: true,
                    text: 'Бот буде реагувати на похідні від слова "хохол".',
                }),
            )
            .row()

            .text(
                `Трансліт ${getSettingsStatus.emoji(group_settings, "ru_translit")}`,
                async (ctx) => {
                    if (!group_settings.ru_vocabulary) {
                        ctx.answerCallbackQuery({
                            show_alert: true,
                            text: "Функція працює лише в режимі переврки по словнику.",
                        });
                        return;
                    }
                    await toggleSetting(ctx.api, chat_id, "ru_translit", BigInt(ctx.from.id));
                    ctx.menu.update();
                },
            )
            .text("?", async (ctx) =>
                ctx.answerCallbackQuery({
                    show_alert: true,
                    text: 'Бот буде перекладати translit назад в кирилицю та перевіряти його на російську.\nПрацює лише з увімкненою перевіркою по словнику.\n\nПриклад: "kak dela" - "как дела"',
                }),
            )
            .row();

        return range;
    })

    .submenu("Виключення", "settings-ru-filter-exceptions")
    .row()

    .back("🔙 Назад");

export default settings_ru_filter;

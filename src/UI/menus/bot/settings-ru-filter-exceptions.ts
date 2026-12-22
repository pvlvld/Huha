import { Menu, MenuRange } from "@grammyjs/menu";
import { MyContext } from "../../../core/context";
import { getChatSettings, toggleSetting } from "../../../helpers/chatSettings";
import { getSettingsStatus } from "./utils";

const settings_ru_filter_exceptions = new Menu<MyContext>("settings-ru-filter-exceptions", {
    autoAnswer: false,
})
    .dynamic(async (ctx) => {
        const range = new MenuRange<MyContext>();
        if (!ctx.msg?.text) return range.text("Щось пішло не так").row();

        const chat_id = BigInt(ctx.msg.text.substring(ctx.msg.text.lastIndexOf("-")));
        const group_settings = await getChatSettings(ctx.api, chat_id);

        range
            .text(
                `Текст в лапках  ${getSettingsStatus.emoji(group_settings, "ignore_quoted")}`,
                async (ctx) => {
                    await toggleSetting(ctx.api, chat_id, "ignore_quoted", BigInt(ctx.from.id));
                    ctx.menu.update();
                },
            )
            .text("?", (ctx) => {
                ctx.answerCallbackQuery({
                    show_alert: true,
                    text: 'Бот буде ігнорувати текст в лапках (""/«»).',
                });
            })
            .row()
            .text(
                `Українські літери  ${getSettingsStatus.emoji(
                    group_settings,
                    "ignore_ua_letters",
                )}`,
                async (ctx) => {
                    await toggleSetting(ctx.api, chat_id, "ignore_ua_letters", BigInt(ctx.from.id));
                    ctx.menu.update();
                },
            )
            .text("?", (ctx) => {
                ctx.answerCallbackQuery({
                    show_alert: true,
                    text: "Якщо в повідомленні є хоча б одна українська літера, воно буде проігноровано.",
                });
            })
            .row()
            .text(
                `Білоруська "Ў"  ${getSettingsStatus.emoji(group_settings, "ignore_bel_letters")}`,
                async (ctx) => {
                    await toggleSetting(
                        ctx.api,
                        chat_id,
                        "ignore_bel_letters",
                        BigInt(ctx.from.id),
                    );
                    ctx.menu.update();
                },
            )
            .text("?", (ctx) => {
                ctx.answerCallbackQuery({
                    show_alert: true,
                    text: 'Якщо в повідомленні є хоча б одна літера "Ў", воно буде проігноровано.',
                });
            })
            .row()
            .text(
                `Польські літери"  ${getSettingsStatus.emoji(
                    group_settings,
                    "ignore_pol_letters",
                )}`,
                async (ctx) => {
                    await toggleSetting(
                        ctx.api,
                        chat_id,
                        "ignore_pol_letters",
                        BigInt(ctx.from.id),
                    );
                    ctx.menu.update();
                },
            )
            .text("?", (ctx) => {
                ctx.answerCallbackQuery({
                    show_alert: true,
                    text: 'Якщо в повідомленні є хоча б одна з літер: "ą, ć, ę, ł, ń, ó, ś, ź, ż", воно буде проігноровано.',
                });
            })
            .row()
            .text(
                `Чеські літери"  ${getSettingsStatus.emoji(group_settings, "ignore_cze_letters")}`,
                async (ctx) => {
                    await toggleSetting(
                        ctx.api,
                        chat_id,
                        "ignore_cze_letters",
                        BigInt(ctx.from.id),
                    );
                    ctx.menu.update();
                },
            )
            .text("?", (ctx) => {
                ctx.answerCallbackQuery({
                    show_alert: true,
                    text: 'Якщо в повідомленні є хоча б одна з літер: "á, č, ď, é, ě, í, ň, ó, ř, š, ť, ú, ů, ý, ž", воно буде проігноровано.',
                });
            })
            .row()
            .text(
                `Переслане ${getSettingsStatus.emoji(group_settings, "ignore_forward")}`,
                async (ctx) => {
                    await toggleSetting(ctx.api, chat_id, "ignore_forward", BigInt(ctx.from.id));
                    ctx.menu.update();
                },
            )
            .text("?", (ctx) => {
                ctx.answerCallbackQuery({
                    show_alert: true,
                    text: "Ігнорування пересланих повідомлень. Діє як на діалоги, так і на канали.",
                });
            })
            .row()
            .text(
                `Прийменники ${getSettingsStatus.emoji(
                    group_settings,
                    "ignore_preposition_if_ua_letters",
                )}`,
                async (ctx) => {
                    await toggleSetting(
                        ctx.api,
                        chat_id,
                        "ignore_preposition_if_ua_letters",
                        BigInt(ctx.from.id),
                    );
                    ctx.menu.update();
                },
            )
            .text("?", (ctx) => {
                ctx.answerCallbackQuery({
                    show_alert: true,
                    text: 'Якщо у повідомленні є російські прийменники: "и / с / к" та українські літери, воно буде проігноровано.',
                });
            })
            .row();

        return range;
    })
    .back("🔙 Назад");

export default settings_ru_filter_exceptions;

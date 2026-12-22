/** The "російська" menu and its filter submenus. */
import { Menu } from "@grammyjs/menu";
import type { MyContext } from "../../../core/context";
import { help, question } from "../chat-settings.texts";
import {
    alertIfBotLacksRight,
    ask,
    explain,
    forSettings,
    mark,
    save,
    switchRow,
    toggle,
} from "./chat-menu";
import { punishmentMenu, punishmentTimeMenu } from "./punishment";

export const russianMenu = new Menu<MyContext>("settings-ru", { autoAnswer: false }).dynamic(
    forSettings(({ range, chatId, settings }) => {
        range
            .text(`Видаляти ${mark(settings.ru_remove)}`, async (ctx) => {
                if (!settings.ru_remove && (await alertIfBotLacksRight(ctx, chatId, "ru_remove"))) {
                    return;
                }
                await toggle(chatId, "ru_remove")(ctx);
            })
            .row()
            .submenu("Налаштування фільтру", "settings-ru-filter")
            .row()
            .submenu("Покарання", "settings-ru-restriction")
            .row()
            .back("🔙 Назад");
    }),
);

export const russianPunishmentMenu = punishmentMenu(
    "settings-ru-restriction",
    "ru_restrict_type",
    "settings-ru-restriction-time",
    { autoAnswer: false },
);

export const russianPunishmentTimeMenu = punishmentTimeMenu(
    "settings-ru-restriction-time",
    "ru_restrict_time",
    "askAndSetUserInputRuRestrictionTime",
);

export const filterMenu = new Menu<MyContext>("settings-ru-filter", { autoAnswer: false })
    .submenu("Режим фільтру", "settings-ru-filter-mode")
    .row()
    .submenu("Поріг", "settings-ru-filter-threshold")
    .text("?", explain(help.threshold))
    .row()
    .dynamic(
        forSettings((view) => {
            const { chatId, settings } = view;
            switchRow(view, "Прийменники", "ru_preposition", help.prepositions);
            switchRow(view, '"Хохол"', "restrict_hohol", help.hohol);
            switchRow(view, "Трансліт", "ru_translit", help.translit, async (ctx) => {
                if (!settings.ru_vocabulary) {
                    await explain(help.translitNeedsVocabulary)(ctx);
                    return;
                }
                await toggle(chatId, "ru_translit")(ctx);
            });
        }),
    )
    .submenu("Виключення", "settings-ru-filter-exceptions")
    .row()
    .back("🔙 Назад");

export const filterModeMenu = new Menu<MyContext>("settings-ru-filter-mode", { autoAnswer: false })
    .dynamic(
        forSettings((view) => {
            const { chatId, settings } = view;
            // The vocabulary check builds on the letter check, and translit on the vocabulary.
            switchRow(
                view,
                "Літери",
                "ru_letters",
                help.letters,
                settings.ru_letters
                    ? save(chatId, {
                          ru_vocabulary: false,
                          ru_letters: false,
                          ru_translit: false,
                      })
                    : toggle(chatId, "ru_letters"),
            );
            switchRow(
                view,
                "Словник",
                "ru_vocabulary",
                help.vocabulary,
                save(
                    chatId,
                    settings.ru_vocabulary
                        ? { ru_vocabulary: false, ru_translit: false }
                        : { ru_letters: true, ru_vocabulary: true },
                ),
            );
        }),
    )
    .back("🔙 Назад");

export const thresholdMenu = new Menu<MyContext>("settings-ru-filter-threshold")
    .dynamic(
        forSettings(({ range, chatId, settings }) => {
            const { ru_threshold_type: type, ru_threshold: threshold } = settings;
            const byNumber = type === "number";

            range
                .text(
                    byNumber
                        ? `Кількість ${mark(true)}/ Відсоток`
                        : `Кількість / Відсоток ${mark(true)}`,
                    // Each type starts from its own threshold: 15% or 1 word.
                    save(chatId, {
                        ru_threshold_type: byNumber ? "percent" : "number",
                        ru_threshold: byNumber ? 15 : 1,
                    }),
                )
                .row();

            if (byNumber) {
                for (const words of [1, 2, 3, 4, 5]) {
                    const chosen = threshold === words ? ` ${mark(true)}` : "";
                    range.text(`${words}${chosen}`, save(chatId, { ru_threshold: words }));
                }
                range.row();
            } else if (type === "percent") {
                range
                    .text(`Поріг: ${threshold}%`)
                    .row()
                    .text("Змінити", ask("askAndSetUserInputThreshold", question.threshold(chatId)))
                    .row();
            }
        }),
    )
    .back("🔙 Назад");

export const exceptionsMenu = new Menu<MyContext>("settings-ru-filter-exceptions", {
    autoAnswer: false,
})
    .dynamic(
        forSettings((view) => {
            switchRow(view, "Текст в лапках ", "ignore_quoted", help.ignoreQuoted);
            switchRow(view, "Українські літери ", "ignore_ua_letters", help.ignoreUaLetters);
            switchRow(view, 'Білоруська "Ў" ', "ignore_bel_letters", help.ignoreBelLetters);
            switchRow(view, 'Польські літери" ', "ignore_pol_letters", help.ignorePolLetters);
            switchRow(view, 'Чеські літери" ', "ignore_cze_letters", help.ignoreCzeLetters);
            switchRow(view, "Переслане", "ignore_forward", help.ignoreForward);
            switchRow(
                view,
                "Прийменники",
                "ignore_preposition_if_ua_letters",
                help.ignorePrepositionIfUaLetters,
            );
        }),
    )
    .back("🔙 Назад");

/** The submenus that choose a punishment and its length, the same for Russian and for media. */
import { Menu } from "@grammyjs/menu";
import type { MyContext } from "../../../core/context";
import { getChatSettingsParam } from "../chat-settings.service";
import type { QuestionId } from "../chat-settings.questions";
import { question } from "../chat-settings.texts";
import type { RestrictType } from "../chat-settings.defaults";
import {
    alertIfBotLacksRight,
    ask,
    type Click,
    forChat,
    forSettings,
    mark,
    save,
} from "./chat-menu";

export function punishmentMenu(
    id: string,
    key: "ru_restrict_type" | "media_restrict_type",
    timeMenuId: string,
) {
    // The "bot lacks the right" popup has to be the first answer to the press: the menu gives none.
    return new Menu<MyContext>(id, { autoAnswer: false })
        .dynamic(
            forSettings(({ range, chatId, settings }) => {
                const current = settings[key];
                const choose =
                    (type: RestrictType): Click =>
                    async (ctx) => {
                        if (!(await alertIfBotLacksRight(ctx, chatId, key))) {
                            await save(chatId, { [key]: type })(ctx);
                        } else if (current === "ban" || current === "mute") {
                            await save(chatId, { [key]: "off" })(ctx);
                        }
                    };

                range
                    .text(`Вимкнути ${mark(current === "off")}`, (ctx) =>
                        current !== "off"
                            ? save(chatId, { [key]: "off" })(ctx)
                            : ctx.answerCallbackQuery(),
                    )
                    .row()
                    .text(`Мут  ${mark(current === "mute")}`, choose("mute"))
                    .row()
                    .text(`Бан  ${mark(current === "ban")}`, choose("ban"))
                    .row()
                    .submenu("Термін покарання", timeMenuId)
                    .row();
            }),
        )
        .back("🔙 Назад");
}

export function punishmentTimeMenu(
    id: string,
    key: "ru_restrict_time" | "media_restrict_time",
    conversation: QuestionId,
) {
    return new Menu<MyContext>(id)
        .dynamic(
            forChat(async (range, chatId, ctx) => {
                range
                    .text(`Термін: ${await getChatSettingsParam(ctx.api, chatId, key)} секунд`)
                    .row()
                    .text(
                        "Змінити",
                        ask(conversation, question.punishmentTime(chatId), {
                            parse_mode: "Markdown",
                            link_preview_options: { is_disabled: true },
                        }),
                    )
                    .row();
            }),
        )
        .back("🔙 Назад");
}

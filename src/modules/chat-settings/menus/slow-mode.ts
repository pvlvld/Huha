import { Menu } from "@grammyjs/menu";
import moment from "moment";
import type { MyContext } from "../../../core/context";
import { logger } from "../../../core/logger";
import { liftSlowModeRestrictions, toggleSetting } from "../chat-settings.service";
import { question } from "../chat-settings.texts";
import { ask, forSettings, toggle } from "./chat-menu";

const state = (on: boolean) => (on ? "Увімкнено" : "Вимкнено");

export const slowModeMenu = new Menu<MyContext>("settings-slow-mode")
    .dynamic(
        forSettings(({ range, chatId, settings }) => {
            const minutes = settings.slow_mode_minutes;
            moment.locale("uk");
            range
                .text(`Повільний режим: ${state(settings.slow_mode)}`, async (ctx) => {
                    const on = await toggleSetting(
                        ctx.api,
                        chatId,
                        "slow_mode",
                        BigInt(ctx.from.id),
                    );
                    if (!on) liftSlowModeRestrictions(chatId).catch((e) => logger.error(e));
                    ctx.menu.update();
                })
                .row()
                .text(
                    `Сповіщення про ⏳ режим: ${state(settings.slow_mode_notification)}`,
                    toggle(chatId, "slow_mode_notification"),
                )
                .row()
                .text(
                    `Затримка: ${minutes > 0 ? moment.duration(minutes, "minutes").humanize() : "Вимкнено"}`,
                )
                .row()
                .text(
                    "Змінити",
                    ask("askAndSetChatSlowMode", question.slowMode(chatId), {
                        parse_mode: "Markdown",
                        link_preview_options: { is_disabled: true },
                    }),
                )
                .row();
        }),
    )
    .back("🔙 Назад");

import { Menu, MenuRange } from "@grammyjs/menu";
import { MyContext } from "../../../types/context";
import {
    getChatSettings,
    getChatSettingsParam,
    toggleSetting,
} from "../../../helpers/chatSettings";
import moment from "moment";
import redis from "../../../db/redis";

export function getSlowModeRestrictionKeyBase(chat_id: number) {
    return `chat:${chat_id}:user_slow_mode:`;
}

export function getSlowModeRestrictionKey(chat_id: number, user_id: number) {
    return `chat:${chat_id}:user_slow_mode:${user_id}`;
}

const settings_slow_mode = new Menu<MyContext>("settings-slow-mode")
    .dynamic(async (ctx) => {
        const range = new MenuRange<MyContext>();
        if (!ctx.msg?.text) return range.text("Щось пішло не так").row();

        const chat_id = BigInt(ctx.msg.text.substring(ctx.msg.text.lastIndexOf("-")));
        const settings = await getChatSettings(chat_id);
        const currentTimeout = settings.slow_mode_minutes;
        moment.locale("uk");
        range
            .text(
                `Повільний режим: ${settings.slow_mode ? "Увімкнено" : "Вимкнено"}`,
                async (ctx) => {
                    const status = await toggleSetting(
                        chat_id,
                        "slow_mode",
                        BigInt(ctx.from?.id || -1),
                    );
                    if (!status) {
                        redis
                            .deleteKeysByPattern(
                                `${getSlowModeRestrictionKeyBase(Number(chat_id))}*`,
                            )
                            .catch(() => {});
                    }
                    ctx.menu.update();
                },
            )
            .row()
            .text(
                `Сповіщення про ⏳ режим: ${settings.slow_mode_notification ? "Увімкнено" : "Вимкнено"}`,
                async (ctx) => {
                    await toggleSetting(
                        chat_id,
                        "slow_mode_notification",
                        BigInt(ctx.from?.id || -1),
                    );
                    ctx.menu.update();
                },
            )
            .row()
            .text(
                `Затримка: ${currentTimeout > 0 ? moment.duration(currentTimeout, "minutes").humanize() : "Вимкнено"}`,
            )
            .row()
            .text("Змінити", async (ctx) => {
                await ctx.reply(
                    `Надішліть бажану затримку в хвилинах.\nОдин учасник миоже надсилати лише 1 повідомлення за цей час. Максимальна затримка - тиждень.\nОбмеження не діє на адміністраторів.\n\nПісля зміни затримки всі діючі обмеження будуть зняті!\n\nid: ${chat_id}`,
                    {
                        reply_markup: { force_reply: true },
                        parse_mode: "Markdown",
                        link_preview_options: { is_disabled: true },
                    },
                );
                await ctx.conversation.enter("askAndSetChatSlowMode");
            })
            .row();

        return range;
    })
    .back("🔙 Назад");

export default settings_slow_mode;

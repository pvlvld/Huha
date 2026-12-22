import { Menu } from "@grammyjs/menu";
import type { MyContext } from "../../../core/context";
import { help } from "../chat-settings.texts";
import { forSettings, toggle } from "./chat-menu";

export const casMenu = new Menu<MyContext>("settings-cas", { autoAnswer: false })
    .dynamic(
        forSettings(({ range, chatId, settings }) => {
            range
                .text(`CAS:  ${settings.cas_check ? "✅" : "❌"}`, toggle(chatId, "cas_check"))
                .text("?", async (ctx) => {
                    await Promise.all([ctx.answerCallbackQuery(), ctx.reply(help.cas)]);
                })
                .row();
        }),
    )
    .back("🔙 Назад");

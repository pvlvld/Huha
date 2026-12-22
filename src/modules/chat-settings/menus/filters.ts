/** The menu of one chat: its sections and the reset. */
import { Menu } from "@grammyjs/menu";
import type { MyContext } from "../../../core/context";
import { logger } from "../../../core/logger";
import { resetChatSettings } from "../chat-settings.service";
import { ownerNotice, SOMETHING_WRONG } from "../chat-settings.texts";
import { notifyOwner } from "../notify-owner.service";
import { chatIdOf } from "./chat-menu";

export const filtersMenu = new Menu<MyContext>("settings-filters")
    .submenu("російська", "settings-ru")
    .row()
    .submenu("Попередження", "settings-alert")
    .row()
    .submenu("CAS / Спам", "settings-cas")
    .row()
    .submenu("Медіа", "settings-media")
    .row()
    .submenu("Запити на вступ", "settings-joinRequests")
    .row()
    .submenu("Ігнорування", "settings-ignore")
    .row()
    .submenu("Повільний режим", "settings-slow-mode")
    .row()
    .submenu("Копіювати налаштування", "settings-copy")
    .row()
    .text("Скинути налаштування", async (ctx) => {
        if (!ctx.msg?.text) return ctx.reply(SOMETHING_WRONG);

        const chatId = chatIdOf(ctx.msg.text);
        const reset = await resetChatSettings(ctx.api, chatId).catch((e) => logger.error(e));
        if (!reset) return;

        await notifyOwner(ctx.api, chatId, ctx.from.id, async (admin_name) => {
            const { title } = await ctx.api.getChat(Number(chatId));
            return ownerNotice.reset(title || String(chatId), admin_name);
        });
    })
    .row()
    .back("🔙 Назад", (ctx) => ctx.editMessageText("Налаштування"));

import { Menu } from "@grammyjs/menu";
import type { MyContext } from "../../../core/context";
import { logger } from "../../../core/logger";
import { formatChat, getChatSettings, setChatSettings } from "../chat-settings.service";
import { help, ownerNotice } from "../chat-settings.texts";
import { notifyOwner } from "../notify-owner.service";
import { getAdminGroups } from "../settings-access.service";
import { explain, forChat } from "./chat-menu";

export const copyMenu = new Menu<MyContext>("settings-copy", { autoAnswer: false }).dynamic(
    forChat(async (range, chatId, ctx) => {
        range.text("?", explain(help.copy)).row();

        const chats = await getAdminGroups(BigInt(ctx.from?.id ?? -1));
        for (const id in chats) {
            range
                .text(chats[id], async (ctx) => {
                    const settings = await getChatSettings(ctx.api, BigInt(id));
                    const target = await ctx.api.getChat(Number(chatId));
                    await setChatSettings(ctx.api, await formatChat(ctx.api, target), settings);
                    ctx.answerCallbackQuery(`Успішно застосовано налаштування ${chats[id]}`).catch(
                        (e) => logger.error(e),
                    );

                    await notifyOwner(ctx.api, chatId, ctx.from.id, (admin_name) =>
                        ownerNotice.copied(
                            chats[Number(chatId)] || String(chatId),
                            admin_name,
                            chats[id],
                        ),
                    );
                })
                .row();
        }

        range.row().back("🔙 Назад");
    }),
);

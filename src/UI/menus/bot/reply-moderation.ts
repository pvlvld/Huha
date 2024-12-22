import { Menu, MenuRange } from "@grammyjs/menu";
import { MyGroupContext } from "../../../types/context";
import { isFromAdmin } from "../../../helpers/isFromAdmin";
import { extractMetadata } from "../../../helpers/metadata";

const reply_moderation_menu = new Menu<MyGroupContext>("reply-moderation-menu", {
    autoAnswer: false,
}).dynamic(async (ctx) => {
    const range = new MenuRange<MyGroupContext>();
    if (!ctx.msg?.text) return range.text("Щось пішло не так").row();

    const chat_id = ctx.chat.id;
    const settings = ctx.chat.settings;

    if (!settings.ru_remove) {
        range.text("Видалити", async (ctx) => {
            if (!(await isFromAdmin(ctx))) return;
            ctx.editMessageText(ctx.msg!.text!, { reply_markup: undefined }).catch(console.error);
            const metadata = extractMetadata(ctx.msg as any);
            if (!metadata) return void console.log("No metadata");
            if (ctx.msg?.reply_to_message) {
                await ctx.api.deleteMessage(chat_id, metadata.mid).catch((e) => {
                    if (e.description.includes("not enough rights")) {
                        return ctx
                            .answerCallbackQuery("У бота немає прав на видалення.")
                            .catch((e) => {});
                    } else {
                        console.error(e);
                    }
                });
            }
        });
    }

    if (!(settings.ru_restrict_type === "ban")) {
        range.text("Бан", async (ctx) => {
            if (!(await isFromAdmin(ctx))) return;
            ctx.editMessageText(ctx.msg!.text!, { reply_markup: undefined }).catch((e) => {});
            const metadata = extractMetadata(ctx.msg as any);
            if (!metadata) return;
            if (!settings.ru_remove) {
                ctx.api.deleteMessage(chat_id, metadata.mid).catch((e) => {});
            }
            if (ctx.msg?.reply_to_message) {
                await ctx.api.banChatMember(chat_id, metadata.uid).catch(async (e) => {
                    if (e.description.includes("user is an administrator of the chat")) {
                        await ctx
                            .answerCallbackQuery("Не можна забанити адміністратора чату.")
                            .catch(console.error);
                        return;
                    }
                    if (e.description.includes("can't remove chat owner")) {
                        await ctx
                            .answerCallbackQuery("Не можна забанити власника чату.")
                            .catch((e) => {});
                        return;
                    }

                    if (e.description.includes("not enough rights")) {
                        await ctx.answerCallbackQuery("У бота немає прав на бан.").catch((e) => {});
                        return;
                    }

                    await ctx
                        .answerCallbackQuery("Щось пішло не так. Не вдалось забанити.")
                        .catch((e) => {});
                    console.error(e);
                });
            }
        });
    }

    return range;
});

export default reply_moderation_menu;

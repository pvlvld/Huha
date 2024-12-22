import { Menu, MenuRange } from "@grammyjs/menu";
import { MyGroupContext } from "../../../types/context";
import { isFromAdmin } from "../../../helpers/isFromAdmin";
import { extractMetadata } from "../../../helpers/metadata";
import { getChatOwner } from "../../../helpers/getChatOwner";
import { getChatAdmins } from "../../../helpers/getChatAdmins";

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
                const isBanned =
                    (await ctx.api.banChatMember(chat_id, metadata.uid).catch(async (e) => {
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
                            await ctx
                                .answerCallbackQuery("У бота немає прав на бан.")
                                .catch((e) => {});
                            return;
                        }

                        await ctx
                            .answerCallbackQuery("Щось пішло не так. Не вдалось забанити.")
                            .catch((e) => {});
                        console.error(e);
                    })) || false;

                if (isBanned) {
                    const chat_id = BigInt(ctx.chat.id);
                    const owner_id = Number((await getChatOwner(chat_id))?.id ?? 0);
                    if (owner_id === ctx.from.id) return;
                    if (owner_id == 0 || owner_id === ctx.from.id) return;

                    let admin_name = "Адмін";
                    for (let admin of (await getChatAdmins(chat_id)).values()) {
                        if (Number(admin.id) === ctx.from.id) {
                            admin_name = admin.name;
                            break;
                        }
                    }

                    ctx.api
                        .sendMessage(
                            owner_id,
                            `Чат: "${
                                (await ctx.api.getChat(Number(chat_id))).title || chat_id
                            }"\nАдміністратор ${admin_name} видав бан за російську <a href="tg://user?id=${
                                metadata.uid
                            }">користувачу</a>.`,
                            {
                                disable_notification: true,
                                link_preview_options: { is_disabled: true },
                                parse_mode: "HTML",
                            }
                        )
                        .catch((e) => {});
                }
            }
        });
    }

    return range;
});

export default reply_moderation_menu;

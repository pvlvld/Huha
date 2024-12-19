import { Menu, MenuRange } from "@grammyjs/menu";
import { MyGroupContext } from "../../../types/context";

const reply_moderation_menu = new Menu<MyGroupContext>("reply-moderation-menu").dynamic(
    async (ctx) => {
        const range = new MenuRange<MyGroupContext>();
        if (!ctx.msg?.text) return range.text("Щось пішло не так").row();

        const chat_id = ctx.chat.id;
        const settings = ctx.chat.settings;

        if (!settings.ru_remove) {
            range.text("Видалити", async (ctx) => {
                ctx.editMessageText(ctx.msg!.text!, { reply_markup: undefined }).catch((e) => {});
                if (ctx.msg?.reply_to_message) {
                    await ctx.api
                        .deleteMessage(chat_id, ctx.msg.reply_to_message.message_id)
                        .catch((e) => {
                            if (e.description.includes("not enough rights")) {
                                return ctx.reply("У бота немає прав на видалення").catch((e) => {});
                            }
                        });
                }
            });
        }

        if (!(settings.ru_restrict_type === "ban")) {
            range.text("Бан", async (ctx) => {
                ctx.editMessageText(ctx.msg!.text!, { reply_markup: undefined }).catch((e) => {});
                if (ctx.msg?.reply_to_message) {
                    await ctx.api
                        .banChatMember(chat_id, ctx.msg.reply_to_message.from!.id)
                        .catch((e) => {
                            if (e.description.includes("user is an administrator of the chat")) {
                                return ctx
                                    .reply("Не можна забанити адміністратора чату")
                                    .catch((e) => {});
                            }

                            if (e.description.includes("not enough rights")) {
                                return ctx.reply("У бота немає прав на бан").catch((e) => {});
                            }
                        });
                }
            });
        }

        return range;
    }
);

export default reply_moderation_menu;

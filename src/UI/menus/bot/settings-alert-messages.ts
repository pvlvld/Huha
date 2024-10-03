import { Menu, MenuRange } from "@grammyjs/menu";
import { MyContext } from "../../../types/context";
import { getChatSettings, updateChatSettingsParam } from "../../../helpers/chatSettings";

export const settings_alert_messages = new Menu<MyContext>("settings-alert-messages", {
    autoAnswer: false,
}).dynamic(async (ctx) => {
    const range = new MenuRange<MyContext>();
    if (!ctx.msg?.text) return range.text("Щось пішло не так").row();

    let chat_id: bigint = 0n;
    try {
        chat_id = BigInt(ctx.msg.text.substring(ctx.msg.text.lastIndexOf("-")));
    } catch (e) {}
    if (!chat_id) return;

    const group_settings = await getChatSettings(chat_id);

    const prompt = `Надішліть нову відповідь.
          Максимальна довжина: ${group_settings.reply_max_length}.
          Максимальна кількість: ${group_settings.reply_max_amount}
          \nid: ${chat_id}`;

    if (group_settings.reply_msg.length === 1) {
        range
            .text(group_settings.reply_msg[0], (ctx) => {
                ctx.reply(group_settings.reply_msg[0], { parse_mode: "Markdown" });
            })
            .row()
            .text("➕", async (ctx) => {
                await ctx.reply(prompt, {
                    reply_markup: { force_reply: true },
                });

                await ctx.conversation.enter("askAndSetUserInputReply");
            })
            .row()
            .text("?", (ctx) => {
                ctx.answerCallbackQuery({
                    text: "Попередження обираються випадково.\n\nШаблони:\n%REASON%: виявлені рос слова\n%REASON_GT%: reason, як посилання на переклад\n%REASON_UK%: виявлені слова українською\n%USERNAME%: ім'я порушника",
                    show_alert: true,
                });
            })
            .row();
    } else if (group_settings.reply_msg.length < group_settings.reply_max_length) {
        group_settings.reply_msg.forEach((msg) => {
            range
                .text(msg, (ctx) => {
                    ctx.reply(
                        group_settings.reply_msg[
                            Number(
                                ctx.callbackQuery?.data?.charAt(
                                    ctx.callbackQuery?.data?.indexOf("/") + 1
                                )
                            )
                        ]
                    );
                })
                .text("🗑", async (ctx) => {
                    await removeReply(
                        chat_id,
                        Number(
                            ctx.callbackQuery?.data?.charAt(
                                ctx.callbackQuery?.data?.indexOf("/") + 1
                            )
                        ),
                        //@ts-expect-error
                        BigInt(ctx.chat.id)
                    );
                    ctx.menu.update();
                })
                .row();
        });
        range
            .text("➕", async (ctx) => {
                await ctx.reply(prompt, {
                    reply_markup: { force_reply: true },
                });

                await ctx.conversation.enter("askAndSetUserInputReply", {
                    overwrite: true,
                });
            })
            .row();
    }

    range.back("🔙 Назад");
    return range;
});

async function removeReply(chat_id: bigint, index: number, admin_id: bigint) {
    const group_settings = await getChatSettings(chat_id);

    if (group_settings.reply_msg.length <= 1) return;

    group_settings.reply_msg.splice(index, 1);

    await updateChatSettingsParam(
        chat_id,
        {
            reply_msg: group_settings.reply_msg,
        },
        admin_id
    );
}

export default settings_alert_messages;

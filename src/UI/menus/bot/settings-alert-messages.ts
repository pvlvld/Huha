import { createHash } from "node:crypto";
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
                ctx.reply(group_settings.reply_msg[0], { parse_mode: "HTML" });
                ctx.answerCallbackQuery();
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
                    text: "Попередження обираються випадково.\n\nШаблони:\n%REASON%: виявлені рос слова\n%REASON_GT%: reason, як посилання на переклад\n%REASON_UK%: виявлені слова українською\n%NAME%: ім'я порушника",
                    show_alert: true,
                });
            })
            .row();
    } else {
        group_settings.reply_msg.forEach((msg) => {
            range
                .text(msg, (ctx) => {
                    ctx.reply(
                        group_settings.reply_msg[
                            Number(ctx.callbackQuery?.data?.charAt(ctx.callbackQuery?.data?.indexOf("/") + 1))
                        ],
                        { parse_mode: "HTML" }
                    );
                    ctx.answerCallbackQuery();
                })
                .text({ text: "🗑", payload: textId(msg) }, async (ctx) => {
                    //@ts-expect-error
                    await removeReply(chat_id, String(ctx.match), BigInt(ctx.chat.id));
                    ctx.menu.update();
                })
                .row();
        });
        if (group_settings.reply_msg.length < group_settings.reply_max_amount) {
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
    }

    range.back("🔙 Назад");
    return range;
});

// The bin carries which text it was drawn for: by the time of the click its row may hold another one.
function textId(text: string) {
    return createHash("sha1").update(text).digest("hex").slice(0, 12);
}

async function removeReply(chat_id: bigint, id: string, admin_id: bigint) {
    await updateChatSettingsParam(
        chat_id,
        ({ reply_msg }) => {
            const index = reply_msg.findIndex((msg) => textId(msg) === id);
            if (index < 0 || reply_msg.length <= 1) return;
            return { reply_msg: reply_msg.filter((_, i) => i !== index) };
        },
        admin_id
    );
}

export default settings_alert_messages;

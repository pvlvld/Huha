import { Menu, MenuRange } from "@grammyjs/menu";
import { MyContext } from "../../../core/context";
import { getChatSettingsParam } from "../../../helpers/chatSettings";

const settings_alert_ttl = new Menu<MyContext>("settings-alert-ttl")
    .dynamic(async (ctx) => {
        const range = new MenuRange<MyContext>();
        if (!ctx.msg?.text) return range.text("Щось пішло не так").row();

        const chat_id = BigInt(ctx.msg.text.substring(ctx.msg.text.lastIndexOf("-")));

        range
            .text(`Затримка: ${await getChatSettingsParam(ctx.api, chat_id, "reply_ttl")} секунд`)
            .row()
            .text("Змінити", async (ctx) => {
                await ctx.reply(
                    `Надішліть бажану затримку видалення в секундах. Мінімум: 5, максиум: 1800 (30хв)\nid: ${chat_id}`,
                    {
                        reply_markup: { force_reply: true },
                    },
                );
                await ctx.conversation.enter("askAndSetUserInputTtl");
            })
            .row();

        return range;
    })
    .back("🔙 Назад");

export default settings_alert_ttl;

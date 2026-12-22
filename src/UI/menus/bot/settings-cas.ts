import { Menu, MenuRange } from "@grammyjs/menu";
import { MyContext } from "../../../core/context";
import { getChatSettings, toggleSetting } from "../../../helpers/chatSettings";

const settings_cas = new Menu<MyContext>("settings-cas", {
    autoAnswer: false,
})
    .dynamic(async (ctx) => {
        const range = new MenuRange<MyContext>();
        if (!ctx.msg?.text) return range.text("Щось пішло не так").row();

        const chat_id = BigInt(ctx.msg.text.substring(ctx.msg.text.lastIndexOf("-")));
        const group_settings = await getChatSettings(ctx.api, chat_id);

        range
            .text(`CAS:  ${group_settings.cas_check ? "✅" : "❌"}`, async (ctx) => {
                await toggleSetting(ctx.api, chat_id, "cas_check", BigInt(ctx.from.id));
                ctx.menu.update();
            })
            .text("?", (ctx) => {
                ctx.answerCallbackQuery();
                ctx.reply(
                    "Система CAS (Combot Anti Spam) автоматично блокує користувачів, які були помічені в інших чатах як спамери або порушники правил. Якщо ця опція увімкнена, бот буде перевіряти кожного учасника на наявність у базі CAS і блокувати їх у разі виявлення порушень.",
                );
            })
            .row();

        return range;
    })
    .back("🔙 Назад");

export default settings_cas;

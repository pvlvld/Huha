import { mainMenu, settingsButton } from "./menus";
import { MyContext } from "../../core/context";

export async function settings_cmd(ctx: MyContext) {
    if (ctx.chat?.type === "private") {
        await ctx.reply("🇺🇦 Налаштування чатів.", { reply_markup: mainMenu });
        return;
    }
    await ctx.reply(
        `Налаштування доступні в [діалозі з ботом.](tg://resolve?domain=${ctx.me.username})`,
        {
            parse_mode: "Markdown",
            reply_markup: settingsButton,
            link_preview_options: { is_disabled: true },
        },
    );
}

export default settings_cmd;

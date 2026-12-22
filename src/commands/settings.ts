import menu_settings from "../UI/menus/bot/settings";
import settings_button from "../UI/menus/bot/settings-button";
import { MyContext } from "../types/context";

export async function settings_cmd(ctx: MyContext) {
    if (ctx.chat?.type === "private") {
        await ctx.reply("🇺🇦 Налаштування чатів.", { reply_markup: menu_settings });
        return;
    }
    await ctx.reply(
        `Налаштування доступні в [діалозі з ботом.](tg://resolve?domain=${ctx.me.username})`,
        {
            parse_mode: "Markdown",
            reply_markup: settings_button,
            link_preview_options: { is_disabled: true },
        },
    );
}

export default settings_cmd;

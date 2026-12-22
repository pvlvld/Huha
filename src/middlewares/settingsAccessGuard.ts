import type { NextFunction } from "grammy";
import type { MyContext } from "../types/context";
import { settingsRefusal } from "../handlers/privateChatHandler";
import { menu_settings } from "../UI/menus/bot/settings";

// Menus that are not bound to a specific chat
const UNGUARDED_MENUS = ["settings-main", "settings-button"];

/**
 * Checks admin rights (cache/DB only, no API) on every click inside chat settings submenus.
 * Entry into chat settings is verified via API in `settings-main`.
 */
export async function settingsAccessGuard(ctx: MyContext, next: NextFunction) {
    const data = ctx.callbackQuery?.data;
    if (!data || ctx.chat?.type !== "private" || !ctx.msg?.text) return next();

    const menu_id = data.split("/")[0];
    if (!menu_id.startsWith("settings-") || UNGUARDED_MENUS.includes(menu_id)) return next();

    const text = ctx.msg.text;
    let chat_id: bigint;
    try {
        chat_id = BigInt(text.substring(text.lastIndexOf("-")));
    } catch {
        return next();
    }

    const refusal = await settingsRefusal(BigInt(ctx.from!.id), chat_id);
    if (!refusal) return next();

    await ctx
        .answerCallbackQuery({
            text: refusal,
            show_alert: true,
        })
        .catch(() => {});
    // Only the menu middleware can render a menu, and `bot.use(menu_settings)` comes after this guard.
    // The data is blanked first, so that the clicked button does not run.
    ctx.callbackQuery!.data = "";
    await menu_settings.middleware()(ctx, async () => {
        await ctx.editMessageText("Налаштування", { reply_markup: menu_settings }).catch(() => {});
    });
}

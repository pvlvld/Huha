import type { NextFunction } from "grammy";
import type { MyContext, MyGroupContext } from "../../core/context";
import { parseCmdArgs } from "../../core/parse-cmd-args";
import { isOwner } from "../../core/permissions";
import { getChatSettings, isBooleanKey, toggleSetting } from "./chat-settings.service";
import { ruRemoveState, SETTINGS_TITLE, settingsInPrivate } from "./chat-settings.texts";
import { mainMenu, settingsButton } from "./menus";

export async function addGroupSettings(ctx: MyContext, next: NextFunction) {
    if (ctx.chat?.type === "group" || ctx.chat?.type === "supergroup") {
        ctx.chat.settings = await getChatSettings(ctx.api, BigInt(ctx.chat.id), true);
    }

    await next();
}

/** /settings: the menu in the private chat, a way there in a group. */
export async function showSettings(ctx: MyContext) {
    if (ctx.chat?.type === "private") {
        await ctx.reply(SETTINGS_TITLE, { reply_markup: mainMenu });
        return;
    }
    await ctx.reply(settingsInPrivate(ctx.me.username), {
        parse_mode: "Markdown",
        reply_markup: settingsButton,
        link_preview_options: { is_disabled: true },
    });
}

/** /ru_remove: an admin switches the removal of Russian from within the group. */
export async function switchRuRemove(ctx: MyGroupContext) {
    const on = await toggleSetting(ctx.api, BigInt(ctx.chat.id), "ru_remove");

    ctx.reply(ruRemoveState(on)).catch(() => {});
    ctx.deleteMessage().catch(() => {});
}

/** `!toggle <setting>` in the group itself. Only the bot owner may name another: `!toggle <chat_id> <setting>`. */
export async function toggleAnySetting(ctx: MyGroupContext) {
    const args = parseCmdArgs(ctx.msg?.text ?? "");
    const setting = args.pop();
    const chat_id = args.pop() ?? String(ctx.chat.id);
    if (!setting || !isBooleanKey(setting) || !/^-?\d+$/.test(chat_id)) return;
    if (chat_id !== String(ctx.chat.id) && !isOwner(ctx)) return;

    const status = await toggleSetting(ctx.api, BigInt(chat_id), setting);
    await ctx.reply(`Toggled ${setting} to ${status}`);
}

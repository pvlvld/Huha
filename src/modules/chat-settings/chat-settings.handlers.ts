import { type CommandContext, InlineKeyboard, type NextFunction } from "grammy";
import { hasExtraText } from "../../core/commands";
import type { MyContext, MyGroupContext } from "../../core/context";
import { parseCmdArgs } from "../../core/parse-cmd-args";
import { isOwner } from "../../core/permissions";
import { getChatSettings, isBooleanKey, toggleSetting } from "./chat-settings.service";
import { ruRemoveState, SETTINGS_IN_PRIVATE } from "./chat-settings.texts";
import { openInGroup, openLink, sendChatList } from "./menu";

export async function addGroupSettings(ctx: MyContext, next: NextFunction) {
    if (ctx.chat?.type === "group" || ctx.chat?.type === "supergroup") {
        ctx.chat.settings = await getChatSettings(ctx.api, BigInt(ctx.chat.id), true);
    }

    await next();
}

/** /settings: the menu itself, hidden from the others in a group, or a way to the private chat. */
export async function showSettings(ctx: CommandContext<MyContext>) {
    if (ctx.chat.type === "private") {
        if (!(await openLink(ctx, ctx.match))) await sendChatList(ctx);
        return;
    }
    if (await openInGroup(ctx)) {
        // A command Telegram already hides from the others has no message to delete.
        if (!hasExtraText(ctx) && ctx.msg.message_id) ctx.deleteMessage().catch(() => {});
        return;
    }
    const payload =
        ctx.chat.type === "supergroup" ? `?start=home_${String(ctx.chat.id).slice(1)}` : "";
    await ctx.reply(SETTINGS_IN_PRIVATE, {
        reply_markup: new InlineKeyboard().url(
            "Налаштування",
            `https://t.me/${ctx.me.username}${payload}`,
        ),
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

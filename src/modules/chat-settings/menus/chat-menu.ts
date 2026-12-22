/** The building blocks of a menu about one chat. */
import { type MenuFlavor, MenuRange } from "@grammyjs/menu";
import type { Filter } from "grammy";
import type { MyContext } from "../../../core/context";
import { getBotPermissions } from "../../chats";
import type { QuestionId } from "../chat-settings.questions";
import { getChatSettings, toggleSetting, updateChatSettingsParam } from "../chat-settings.service";
import { BOT_LACKS_RIGHT, SOMETHING_WRONG } from "../chat-settings.texts";
import type { BooleanSettingKey, ChatSettings } from "../chat-settings.types";

export type Click = (ctx: Filter<MyContext, "callback_query:data"> & MenuFlavor) => unknown;

export interface IChatView {
    range: MenuRange<MyContext>;
    chatId: bigint;
    settings: ChatSettings;
}

export const mark = (on: boolean) => (on ? "🟢" : "🔴");

/** The message a chat's menu hangs on ends with the id of that chat. Throws if it does not. */
export const chatIdOf = (text: string) => BigInt(text.substring(text.lastIndexOf("-")));

/** The dynamic part of a menu about the chat named in its message. */
export function forChat(
    build: (range: MenuRange<MyContext>, chatId: bigint, ctx: MyContext) => unknown,
) {
    return async (ctx: MyContext) => {
        const range = new MenuRange<MyContext>();
        if (!ctx.msg?.text) return range.text(SOMETHING_WRONG).row();
        await build(range, chatIdOf(ctx.msg.text), ctx);
        return range;
    };
}

/** `forChat` for a menu that shows the current settings. */
export function forSettings(build: (view: IChatView, ctx: MyContext) => unknown) {
    return forChat(async (range, chatId, ctx) =>
        build({ range, chatId, settings: await getChatSettings(ctx.api, chatId) }, ctx),
    );
}

export function toggle(chatId: bigint, key: BooleanSettingKey): Click {
    return async (ctx) => {
        await toggleSetting(ctx.api, chatId, key, BigInt(ctx.from.id));
        ctx.menu.update();
    };
}

export function save(chatId: bigint, change: Partial<ChatSettings>): Click {
    return async (ctx) => {
        await updateChatSettingsParam(ctx.api, chatId, change, BigInt(ctx.from.id));
        ctx.menu.update();
    };
}

export function explain(text: string): Click {
    return (ctx) => ctx.answerCallbackQuery({ show_alert: true, text });
}

/** An on/off button with its "?". */
export function switchRow(
    { range, chatId, settings }: IChatView,
    label: string,
    key: BooleanSettingKey,
    help: string,
    onClick = toggle(chatId, key),
) {
    range
        .text(`${label} ${mark(settings[key])}`, onClick)
        .text("?", explain(help))
        .row();
}

/** Sends a question as a forced reply and starts the conversation that waits for the answer. */
export function ask(
    conversation: QuestionId,
    question: string,
    format: { parse_mode?: "Markdown"; link_preview_options?: { is_disabled: boolean } } = {},
): Click {
    return async (ctx) => {
        await ctx.reply(question, { reply_markup: { force_reply: true }, ...format });
        await ctx.conversation.enter(conversation);
    };
}

const NEEDED_RIGHT = {
    ru_remove: "can_delete_messages",
    join_allow_uk: "can_invite_users",
    join_allow_other: "can_invite_users",
    join_decline_ru: "can_invite_users",
    ru_restrict_type: "can_restrict_members",
    media_restrict_type: "can_restrict_members",
} as const;

/** Whether the bot lacks the right the setting needs. Says so to the user if it does. */
export async function alertIfBotLacksRight(
    ctx: MyContext,
    chatId: bigint,
    setting: keyof typeof NEEDED_RIGHT,
) {
    const right = NEEDED_RIGHT[setting];
    if ((await getBotPermissions(ctx.api, ctx.me.id, chatId))[right]) return false;

    ctx.answerCallbackQuery({ text: BOT_LACKS_RIGHT[right], show_alert: true }).catch(() => {});
    return true;
}

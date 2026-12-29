/**
 * The settings menu: one rich message that every button redraws. In a group it is a hidden message, which only the
 * admin who asked for it sees. Such a message has methods of its own, so the menu plugin cannot drive it.
 */
import { type CallbackQueryContext, Composer } from "grammy";
import config from "../../../config";
import type { MyContext } from "../../../core/context";
import { logger } from "../../../core/logger";
import { getBotPermissions, refreshChatAdmins } from "../../chats";
import {
    formatChat,
    getChatSettings,
    liftSlowModeRestrictions,
    resetChatSettings,
    setChatSettings,
    updateChatSettingsParam,
} from "../chat-settings.service";
import {
    BOT_LACKS_RIGHT,
    BOT_MUST_BE_ADMIN,
    NOT_ADMIN_ANYMORE,
    ownerNotice,
    toast,
} from "../chat-settings.texts";
import { notifyOwner } from "../notify-owner.service";
import { getAdminGroups, settingsRefusal, verifyGroupAdmin } from "../settings-access.service";
import {
    completeChange,
    decodeChange,
    FIRST_MUTE_SECONDS,
    isFirstMute,
    neededRights,
} from "./change";
import { INPUTS, type InputId, isInputId } from "./inputs";
import { chatListScreen, isScreenId, type ScreenId, span, textId } from "./screens";
import { asRichMessage, missingRights, renderChatScreen } from "./view";

type Press = CallbackQueryContext<MyContext>;

const alert = (ctx: Press, text: string) =>
    ctx.answerCallbackQuery({ text, show_alert: true }).catch(() => {});
const say = (ctx: Press, text: string) => ctx.answerCallbackQuery(text).catch(() => {});

const hiddenMessageId = (ctx: Press) => {
    const { message } = ctx.callbackQuery;
    return message && "ephemeral_message_id" in message ? message.ephemeral_message_id : undefined;
};

/** Shows another screen in the same message. */
async function draw(ctx: Press, html: string) {
    const hidden = hiddenMessageId(ctx);
    try {
        if (hidden === undefined) await ctx.editMessageText(asRichMessage(html));
        else
            await ctx.api.editEphemeralMessageText(
                ctx.chat!.id,
                ctx.from.id,
                hidden,
                asRichMessage(html),
            );
    } catch (e) {
        // The button did not change what the screen shows.
        if (!String(e).includes("message is not modified")) throw e;
    }
}

const chatList = async (ctx: MyContext, page = 0) =>
    chatListScreen(
        await getAdminGroups(BigInt(ctx.from!.id)),
        page,
        ctx.me.username!,
        config.SUPPORT_USERNAME,
    );

const drawChat = async (ctx: Press, chat_id: number, screen: ScreenId, arg?: string) =>
    draw(ctx, await renderChatScreen(requestOf(ctx, chat_id), screen, arg));

const requestOf = (ctx: MyContext, chat_id: number) => ({
    api: ctx.api,
    me: ctx.me,
    admin_id: ctx.from!.id,
    chat_id,
    inPrivate: ctx.chat?.type === "private",
});

/** The admin may not configure the chat: says why and takes its settings off the screen. */
async function refuse(ctx: Press, reason: string) {
    await alert(ctx, reason);
    if (hiddenMessageId(ctx) === undefined) await draw(ctx, await chatList(ctx));
    else await close(ctx);
}

const close = (ctx: Press) => ctx.deleteEphemeralMessage().catch(() => {});

/** Opens a chat from the list. Only here Telegram is asked about the admin, the other buttons ask the database. */
async function open(ctx: Press, chat_id: number) {
    const refusal =
        (await verifyGroupAdmin(ctx.api, ctx.from.id, chat_id)) ??
        (await settingsRefusal(BigInt(ctx.from.id), BigInt(chat_id)));
    if (refusal) return refuse(ctx, refusal);

    const rights = await getBotPermissions(ctx.api, ctx.me.id, chat_id).catch(() => undefined);
    if (!rights?.can_manage_chat) return alert(ctx, BOT_MUST_BE_ADMIN);
    await drawChat(ctx, chat_id, "home");
}

/** Tells the admin when the change is not saved. Resolves to nothing then. */
async function saving<T>(ctx: Press, change: Promise<T>): Promise<{ result: T } | undefined> {
    try {
        return { result: await change };
    } catch (e) {
        logger.error(e);
        await alert(ctx, toast.notSaved);
        return undefined;
    }
}

/** Nobody has to wait out the delay the chat had before. */
const freeWaiting = (chat_id: number) =>
    void liftSlowModeRestrictions(BigInt(chat_id)).catch((e) => logger.error(e));

async function save(ctx: Press, chat_id: number, screen: ScreenId, data: string) {
    const change = decodeChange(data);
    if (!change) return drawChat(ctx, chat_id, screen);

    const needed = neededRights(change);
    const findMissing = async (fresh: boolean) => {
        const missing = await missingRights(ctx.api, ctx.me, chat_id, fresh);
        return needed.find((right) => missing.includes(right));
    };
    if (needed.length && (await findMissing(false))) {
        // The known rights may be some minutes old, and the admin may have just given the missing one.
        const missing = await findMissing(true);
        if (missing) {
            await alert(ctx, BOT_LACKS_RIGHT[missing]);
            return drawChat(ctx, chat_id, screen);
        }
    }

    const id = BigInt(chat_id);
    let wasFirstMute = false;
    const saved = await saving(
        ctx,
        updateChatSettingsParam(
            ctx.api,
            id,
            (now) => {
                wasFirstMute = isFirstMute(now, change, "ru") || isFirstMute(now, change, "media");
                return completeChange(now, change);
            },
            BigInt(ctx.from.id),
        ),
    );
    if (!saved) return;
    if (saved.result && ("slow_mode" in change || "slow_mode_minutes" in change))
        freeWaiting(chat_id);

    await say(ctx, wasFirstMute ? toast.muted(span(FIRST_MUTE_SECONDS)) : toast.saved);
    await drawChat(ctx, chat_id, screen);
}

async function deleteText(ctx: Press, chat_id: number, id: string) {
    const saved = await saving(
        ctx,
        updateChatSettingsParam(
            ctx.api,
            BigInt(chat_id),
            ({ reply_msg }) => {
                const index = reply_msg.findIndex((text) => textId(text) === id);
                if (index < 0 || reply_msg.length < 2) return undefined;
                return { reply_msg: reply_msg.toSpliced(index, 1) };
            },
            BigInt(ctx.from.id),
        ),
    );
    if (!saved) return;
    await (saved.result ? say(ctx, toast.textDeleted) : alert(ctx, toast.textIsGone));
    await drawChat(ctx, chat_id, "texts");
}

async function copy(ctx: Press, chat_id: number, source_id: number) {
    const chats = await getAdminGroups(BigInt(ctx.from.id));
    const source = chats[source_id];
    // The source is only data of a button: its settings are for its own admins.
    if (source === undefined) return alert(ctx, NOT_ADMIN_ANYMORE);

    const settings = await getChatSettings(ctx.api, BigInt(source_id));
    const target = formatChat(await ctx.api.getChat(chat_id));
    if (!(await saving(ctx, setChatSettings(ctx.api, target, settings)))) return;
    freeWaiting(chat_id);
    await say(ctx, toast.copied);
    await drawChat(ctx, chat_id, "home");
    await notifyOwner(ctx.api, BigInt(chat_id), ctx.from.id, (admin_name) =>
        ownerNotice.copied(chats[chat_id] ?? String(chat_id), admin_name, source),
    );
}

async function reset(ctx: Press, chat_id: number) {
    const saved = await saving(ctx, resetChatSettings(ctx.api, BigInt(chat_id)));
    if (!saved) return;
    freeWaiting(chat_id);
    await say(ctx, toast.reset);
    await drawChat(ctx, chat_id, "home");
    if (!saved.result) return;
    const chats = await getAdminGroups(BigInt(ctx.from.id));
    await notifyOwner(ctx.api, BigInt(chat_id), ctx.from.id, (admin_name) =>
        ownerNotice.reset(chats[chat_id] ?? String(chat_id), admin_name),
    );
}

async function recheck(ctx: Press, chat_id: number, screen: ScreenId) {
    const missing = await missingRights(ctx.api, ctx.me, chat_id, true);
    await (missing.length ? alert(ctx, toast.rightsMissing) : say(ctx, toast.rightsFine));
    await drawChat(ctx, chat_id, screen);
}

/** Asks for a value as a forced reply and starts the conversation that waits for it. */
async function askFor(ctx: MyContext, chat_id: number, input: InputId) {
    const { ask, conversation } = INPUTS[input];
    const asked = await ctx.reply(ask(chat_id, await getChatSettings(ctx.api, BigInt(chat_id))), {
        reply_markup: { force_reply: true },
        parse_mode: "HTML",
        link_preview_options: { is_disabled: true },
    });
    await ctx.conversation.enter(conversation, chat_id, asked.message_id, input);
}

async function act(ctx: Press, chat_id: number, screen: ScreenId, data: string) {
    const [action, value = ""] = data.split(":");
    if (action === "deltext") return deleteText(ctx, chat_id, value);
    if (action === "copy") return copy(ctx, chat_id, Number(value));
    if (action === "reset") return reset(ctx, chat_id);
    if (action === "recheck") return recheck(ctx, chat_id, screen);
    if (action === "close" && hiddenMessageId(ctx) !== undefined) return close(ctx);
    if (action === "type" && isInputId(value) && ctx.chat?.type === "private")
        return askFor(ctx, chat_id, value);
}

export const settingsMenu = new Composer<MyContext>();

// In a group the menu is only ever a hidden message. A made-up press on any other would draw it for everybody.
settingsMenu.callbackQuery(/^(?:st:|settings-)/, async (ctx, next) => {
    if (ctx.chat?.type === "private" || hiddenMessageId(ctx) !== undefined) await next();
});

// st:go:chats:<page>, or st:<chat id>/ and one of
// go:<screen>[:<about>], s.<screen>:<code>=<value>[,…], act[.<screen>]:<action>[:<value>]
settingsMenu.callbackQuery(/^st:go:chats:(\d{1,4})$/, async (ctx) =>
    draw(ctx, await chatList(ctx, Number(ctx.match[1]))),
);
settingsMenu.callbackQuery(/^st:(-\d{1,15})\/(go|s|act)(?:\.(\w+))?:(.+)$/, async (ctx) => {
    const [, chat, kind, on = "home", data] = ctx.match as RegExpMatchArray;
    const chat_id = Number(chat);
    if (kind === "act" && data === "open") return open(ctx, chat_id);

    const refusal = await settingsRefusal(BigInt(ctx.from.id), BigInt(chat_id));
    if (refusal) return refuse(ctx, refusal);

    const screen = isScreenId(on) ? on : "home";
    if (kind === "s") return save(ctx, chat_id, screen, data);
    if (kind === "act") return act(ctx, chat_id, screen, data);
    const [to, arg] = data.split(":");
    await drawChat(ctx, chat_id, isScreenId(to) ? to : "home", arg);
});
// Buttons of the menu the bot had before this one.
settingsMenu.callbackQuery(/^settings-/, async (ctx) => draw(ctx, await chatList(ctx)));

export const sendChatList = async (ctx: MyContext) =>
    ctx.replyWithRichMessage(asRichMessage(await chatList(ctx)));

/**
 * Why somebody who comes from outside the menu may not configure the chat. An admin whom Telegram knows and the
 * database, which the buttons ask, does not is stored first.
 */
async function refusalOf(ctx: MyContext, chat_id: number): Promise<string | undefined> {
    const refusal = await verifyGroupAdmin(ctx.api, ctx.from!.id, chat_id);
    if (refusal) return refusal;
    const [admin_id, id] = [BigInt(ctx.from!.id), BigInt(chat_id)];
    if (!(await settingsRefusal(admin_id, id))) return;
    await refreshChatAdmins(ctx.api, id, true);
    return settingsRefusal(admin_id, id);
}

const LINK = new RegExp(`^(home|${Object.keys(INPUTS).join("|")})_(\\d{1,15})$`);

/** `/start <what>_<chat id>`: a link from a group's menu. Resolves to whether it was one. */
export async function openLink(ctx: MyContext, payload: string): Promise<boolean> {
    const [, what, id] = LINK.exec(payload) ?? [];
    if (!what) return false;
    const chat_id = -Number(id);

    const refusal = await refusalOf(ctx, chat_id);
    if (refusal) {
        await ctx.reply(refusal);
        await sendChatList(ctx);
    } else if (isInputId(what)) await askFor(ctx, chat_id, what);
    else
        await ctx.replyWithRichMessage(
            asRichMessage(await renderChatScreen(requestOf(ctx, chat_id), "home")),
        );
    return true;
}

/** Opens the menu in the group itself, for the admin only. Resolves to false when it cannot be shown there. */
export async function openInGroup(ctx: MyContext): Promise<boolean> {
    // Somebody who writes as a chat has no account to show a hidden message to.
    if (ctx.chat?.type !== "supergroup" || !ctx.from || ctx.senderChat) return false;
    const chat_id = ctx.chat.id;
    if (await refusalOf(ctx, chat_id)) return false;

    try {
        await ctx.replyWithRichMessage(
            asRichMessage(await renderChatScreen(requestOf(ctx, chat_id), "home")),
            { ephemeral_message_parameters: { receiver_user_id: ctx.from.id } },
        );
        return true;
    } catch (e) {
        logger.error(e);
        return false;
    }
}

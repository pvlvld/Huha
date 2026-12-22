import type { Filter, HearsContext } from "grammy";
import config from "../../config";
import type { MyContext, MyGroupContext } from "../../core/context";
import { reportError } from "../../core/errors";
import Escape from "../../core/escape";
import getUserNameLink from "../../core/getUsernameLink";
import { logger } from "../../core/logger";
import { getMessageText } from "../../core/messageText";
import { deleteMessage, sendMessage } from "../moderation";
import {
    generatedBy,
    interfaceLanguage,
    sendFailed,
    triedToSay,
    UKRAINIAN_TELEGRAM,
    UNKNOWN_NAME,
} from "./extras.texts";
import { ukrainianFromEnglishKeyboard } from "./ukrainianFromEnglishKeyboard";

/** Rewrites the replied message, typed with the wrong keyboard layout. */
export function fixKeyboardLayout(ctx: HearsContext<MyContext>) {
    const original = ctx.msg.reply_to_message;
    if (!original?.from) return;
    const text = getMessageText(original);
    if (!text) return;

    const { first_name, username, id } = original.from;
    return ctx.reply(
        triedToSay(
            getUserNameLink.html(first_name, username, id),
            Escape.html(ukrainianFromEnglishKeyboard(text)),
        ),
        {
            parse_mode: "HTML",
            reply_parameters: { message_id: original.message_id },
            disable_notification: true,
            link_preview_options: { is_disabled: true },
        },
    );
}

/** `/md <text>`: the bot sends the text back with Markdown applied. */
export async function sendAsMarkdown(ctx: MyContext) {
    const author = getUserNameLink.markdown(
        ctx.from?.full_name || UNKNOWN_NAME,
        ctx.from?.username,
        ctx.from?.id || 777000,
    );
    const text = generatedBy(author, ctx.from?.username || "-") + ctx.txt!.slice("/md".length);

    await ctx.reply(text, { parse_mode: "Markdown" }).catch((e) => {
        logger.error(e);
        ctx.reply(sendFailed(config.AUTHOR_USERNAME)).catch(() => {});
    });
}

export async function sendUkrainianTelegramLink(
    ctx: Filter<MyGroupContext, ":text">,
    deleteCommand: boolean,
) {
    const target = ctx.msg.reply_to_message ?? ctx.msg;
    await sendMessage(target.message_id, ctx, UKRAINIAN_TELEGRAM, false, 0).catch((err) =>
        reportError(ctx.api, err, ctx.chat, sendUkrainianTelegramLink.name),
    );

    if (deleteCommand) deleteMessage(ctx.api, BigInt(ctx.chat.id), ctx.msg.message_id);
}

/** The interface language of the replied user, or else of the sender. */
export function showInterfaceLanguage(ctx: HearsContext<MyGroupContext>) {
    const replied = ctx.msg.reply_to_message?.from;
    const user = replied?.first_name ? replied : ctx.from;
    return ctx.reply(interfaceLanguage(user.first_name, user.language_code));
}

import type { Filter, HearsContext } from "grammy";
import type { MyContext, MyGroupContext } from "../../core/context";
import { reportError } from "../../core/errors";
import Escape from "../../core/escape";
import { userLink } from "../../core/user-link";
import { getMessageText } from "../../core/message-text";
import { deleteMessage, sendMessage } from "../moderation";
import { interfaceLanguage, triedToSay, UKRAINIAN_TELEGRAM } from "./extras.texts";
import { ukrainianFromEnglishKeyboard } from "./keyboard-layout";

/** Rewrites the replied message, typed with the wrong keyboard layout. */
export function fixKeyboardLayout(ctx: HearsContext<MyContext>) {
    const original = ctx.msg.reply_to_message;
    if (!original?.from) return;
    const text = getMessageText(original);
    if (!text) return;

    const { first_name, id } = original.from;
    return ctx.reply(
        triedToSay(userLink.html(first_name, id), Escape.html(ukrainianFromEnglishKeyboard(text))),
        {
            parse_mode: "HTML",
            reply_parameters: { message_id: original.message_id },
            disable_notification: true,
            link_preview_options: { is_disabled: true },
        },
    );
}

export async function sendUkrainianTelegramLink(
    ctx: Filter<MyGroupContext, ":text">,
    deleteCommand: boolean,
) {
    const target = ctx.msg.reply_to_message ?? ctx.msg;
    await sendMessage(target.message_id, ctx, UKRAINIAN_TELEGRAM, false, 0).catch((err) =>
        reportError(err, ctx.chat, sendUkrainianTelegramLink.name),
    );

    if (deleteCommand) deleteMessage(ctx.api, BigInt(ctx.chat.id), ctx.msg.message_id);
}

/** The interface language of the replied user, or else of the sender. */
export function showInterfaceLanguage(ctx: HearsContext<MyGroupContext>) {
    const replied = ctx.msg.reply_to_message?.from;
    const user = replied?.first_name ? replied : ctx.from;
    return ctx.reply(interfaceLanguage(user.first_name, user.language_code));
}

import type { GroupTextContext } from "../../core/context";
import { withTimeout } from "../../core/timeout";
import { insertMessageTemplate } from "../chat-settings";
import { deleteMessage } from "./delete-message.service";
import { getRandomInRange } from "./getRandomInRange";
import { ADV_LINK } from "./moderation.texts";
import { sendWarning } from "./send-message.service";
import translate from "./translate.service";
import { getMetadataDot } from "./warning-metadata";

// How long the warning may hold the offending message: translation and sending together.
const WARNING_LIMIT_MS = 3000;
// Less than the whole limit, so that a warning with the fallback link can still be sent in time.
const TRANSLATION_LIMIT_MS = 2000;

/** The warning goes first, then the message is deleted, whatever becomes of the warning. */
export async function warnAndDelete(ctx: GroupTextContext, words: string[]) {
    const { reply_send, ru_remove } = ctx.chat.settings;
    try {
        if (reply_send) await withTimeout(warn(ctx, words), WARNING_LIMIT_MS);
    } finally {
        if (ru_remove) deleteMessage(ctx.api, BigInt(ctx.chat.id), ctx.msg.message_id);
    }
}

async function warn(ctx: GroupTextContext, words: string[]) {
    await sendWarning(ctx.msg.message_id, ctx, await composeWarning(ctx, words));
}

/** One of the chat's warning texts with its placeholders filled in. */
async function composeWarning(ctx: GroupTextContext, words: string[]) {
    const { reply_msg, moderation_buttons } = ctx.chat.settings;
    const listed = words.slice(0, 5).join(", ");
    const reason = listed.length < 50 ? listed : listed.substring(0, 49) + "...";

    let warning = insertMessageTemplate(reply_msg[getRandomInRange(0, reply_msg.length - 1)], ctx)
        .replace(/%REASON%/g, reason)
        .replace(/%REASON_GT%/g, googleTranslateLink(reason));

    if (warning.includes("%REASON_UK%")) {
        let translated: string | undefined;
        if (reason.length > 2) {
            try {
                translated = await withTimeout(translate(reason), TRANSLATION_LIMIT_MS);
            } catch {
                // The link below stands in for a translation that failed or took too long.
            }
        }
        warning = warning.replace(/%REASON_UK%/g, translated ?? googleTranslateLink(reason));
    }

    warning += `\n\n${ADV_LINK}`;

    // Metadata must be the last entity.
    if (moderation_buttons) {
        if (warning.endsWith(".")) warning = warning.slice(0, -1);
        warning += getMetadataDot(ctx);
    }

    return warning;
}

function googleTranslateLink(reason: string) {
    return `<a href="https://translate.google.com/?sl=ru&tl=uk&text=${encodeURIComponent(reason)}">${reason}</a>`;
}

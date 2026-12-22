import config from "../config";
import { logger } from "../core/logger";
import { withTimeout } from "../core/timeout";
import { deleteMessage } from "../helpers/deleteMessage";
import { insertMessageTemplate } from "../helpers/insertMessageTemplates";
import { isFromAdmin } from "../core/permissions";
import { getMetadataDot } from "../helpers/metadata";
import { prepareStringForMarkdown } from "../helpers/prepareStringForMarkdown";
import restrictMember from "../helpers/restrictMember";
import { sendReason } from "../helpers/sendMessage";
import translate from "../helpers/translate";
import { createDetector } from "../detection";
import { ruWords } from "../dictionary";
import type { GroupTextContext } from "../core/context";
import { getRandomInRange } from "../utils/getRandomInRange";
import { markColdStart, startTimer } from "../utils/perfMetrics";
import MessageStats from "../utils/messageStats";
import moment from "moment";
import getUserNameLink from "../utils/getUsernameLink";

moment.locale("uk");

const ADV_TEXT: string[] = [`<a href="https://t.me/DecolonizationUkraine/23911">деколонізація</a>`];

const detect = createDetector({ words: ruWords });

// How long the warning may hold the offending message: translation and sending together.
const WARNING_LIMIT_MS = 3000;
// Less than the whole limit, so that a warning with the fallback link can still be sent in time.
const TRANSLATION_LIMIT_MS = 2000;

// Logic
export async function textHandler(ctx: GroupTextContext): Promise<boolean> {
    const chatSettings = ctx.chat.settings;

    const messageText = ctx.txt?.toLowerCase() ?? "";

    // MEMES
    if (messageText.match(/^смерть р(у|о)сні(!|.)?$/i)) {
        ctx.react("🔥").catch((e) => {});
    }

    if (
        messageText.includes("lsr_offical_bot") ||
        ctx.msg.entities?.some(
            (e) => e.type === "text_link" && e.url?.includes("lsr_offical_bot"),
        ) ||
        messageText.includes("://beacons.ai/")
    ) {
        ctx.deleteMessage().catch((e) => {});
        return false;
    }

    if (config.HEART_REACTION_USER_IDS.includes(ctx.msg.from.id)) ctx.react("❤").catch((e) => {});

    const author = config.AUTHOR_USERNAME?.toLowerCase();
    if (author) {
        if (messageText === `@${author}`) void ctx.react("❤").catch((e) => {});
        if (messageText.includes(author)) ctx.react("👀").catch((e) => {});
    }

    // Not part of the language filter, so checked before its settings. Admins are exempt the same way.
    if (
        chatSettings?.del_fake_username &&
        isFakeUsername(ctx) &&
        !(chatSettings.ignore_admins && (await isFromAdmin(ctx)))
    ) {
        ctx.reply(
            `Повідомлення ${getUserNameLink.html(
                ctx.from.full_name,
                ctx.from.username,
                ctx.from.id,
            )} було видалено через використання фейкового посилання з юзернеймом.`,
            {
                parse_mode: "HTML",
                link_preview_options: {
                    is_disabled: true,
                },
            },
        ).catch((e) => {});
        ctx.deleteMessage().catch((e) => {});
        return true;
    }

    if (!chatSettings?.ru_letters) return false;
    if (!chatSettings.ru_remove && !chatSettings.reply_send) return false;
    if (chatSettings.ignore_forward && ctx.msg.forward_origin) return false;
    if (chatSettings.ignore_admins && (await isFromAdmin(ctx))) return false;

    markColdStart("first message checked");
    const stopTimer = startTimer();

    const verdict = detect(messageText, chatSettings);
    stopTimer();

    if (verdict.isRussian) {
        restrictMember.settings_based(ctx);

        warnAndDelete(ctx, verdict.words).catch((e) =>
            logger.error("Can`t warn about a removed message", e),
        );

        MessageStats.count_del_msg();

        log(ctx, verdict.text, verdict.words);
        return true;
    }

    if (messageText.includes("weep.world")) {
        ctx.deleteMessage().catch((e) => {});
        return true;
    }
    return false;
}

/** The warning goes first, then the message is deleted, whatever becomes of the warning. */
async function warnAndDelete(ctx: GroupTextContext, words: string[]) {
    const { reply_send, ru_remove } = ctx.chat.settings;
    try {
        if (reply_send) await withTimeout(warn(ctx, words), WARNING_LIMIT_MS);
    } finally {
        if (ru_remove) deleteMessage(ctx.api, BigInt(ctx.chat.id), ctx.msg.message_id);
    }
}

async function warn(ctx: GroupTextContext, words: string[]) {
    const { moderation_buttons, reply_remove, reply_ttl } = ctx.chat.settings;
    await sendReason(
        ctx.msg.message_id,
        ctx,
        await getDeleteReasonMessage(ctx, words),
        reply_remove,
        reply_ttl,
        moderation_buttons,
    );
}

async function getDeleteReasonMessage(ctx: GroupTextContext, RU_WORDS_IN_MESSAGE: string[]) {
    // Truncate the array if it has more than 5 elements.
    const RU_WORDS = [...RU_WORDS_IN_MESSAGE];
    if (RU_WORDS.length > 5) RU_WORDS.length = 5;

    let ruWordsString = RU_WORDS.join(", ");

    const reason = `${ruWordsString.length < 50 ? ruWordsString : ruWordsString.substring(0, 49) + "..."}`;

    let reply = insertMessageTemplate(
        ctx.chat.settings.reply_msg[getRandomInRange(0, ctx.chat.settings.reply_msg.length - 1)],
        ctx,
    );

    reply = reply.replace(/%REASON%/g, reason);

    reply = reply.replace(/%REASON_GT%/g, getReasonGoogleTranslateLink(reason));

    if (reply.indexOf("%REASON_UK%") !== -1) {
        try {
            if (reason.length > 2) {
                const translated = await withTimeout(translate(reason), TRANSLATION_LIMIT_MS);
                reply = reply.replace(/%REASON_UK%/g, translated);
            } else {
                reply = reply.replace(/%REASON_UK%/g, getReasonGoogleTranslateLink(reason));
            }
        } catch (error) {
            reply = reply.replace(/%REASON_UK%/g, getReasonGoogleTranslateLink(reason));
        }
    }

    if (ADV_TEXT.length > 0) {
        reply += "\n\n";
        // reply += `реклама: ${ADV_TEXT[getRandomInRange(0, ADV_TEXT.length - 1)]}`;
        reply += `${ADV_TEXT[getRandomInRange(0, ADV_TEXT.length - 1)]}`;
    }

    // METADATA. Must be at the end.
    if (ctx.chat.settings.moderation_buttons) {
        if (reply.at(-1) === ".") {
            reply = reply.slice(0, -1);
        }
        reply += getMetadataDot(ctx);
    }

    return reply;
}

function getReasonGoogleTranslateLink(reason: string) {
    return `<a href="https://translate.google.com/?sl=ru&tl=uk&text=${encodeURIComponent(reason)}">${reason}</a>`;
}

function log(ctx: GroupTextContext, messageText: string, RU_WORDS_IN_MESSAGE: string[]) {
    const log_message = `
  Deleted Message:

  Chat:
    Title: ${ctx.chat.title}
    @${ctx.chat.type !== "group" ? ctx.chat?.username : "-"}
    ID: [${ctx.chat.id}](t.me/c/${Math.sign(ctx.chat.id) ? ctx.chat.id.toString().slice(4) : ctx.chat.id})

  From:
    Name: [${ctx.from.full_name}](tg://user?id=${ctx.from.id})
    Tag: @${ctx.from?.username ?? "-"}
    ID: ${ctx.from.id}

  Message:
    ${messageText}
  Reason: ${[...RU_WORDS_IN_MESSAGE].join(", ")}`;

    logger.info(log_message);
    ctx.api
        .sendMessage(config.DADDY, prepareStringForMarkdown(log_message), {
            parse_mode: "Markdown",
        })
        .catch(() => logger.error("Can`t send deleted message log"));
}

/** A link shown as "@name" that leads somewhere else. */
function isFakeUsername(ctx: GroupTextContext) {
    return ctx.entities("text_link").some((entity) => entity.text.startsWith("@"));
}

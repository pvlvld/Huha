import type { Message } from "@grammyjs/types";
import { bot } from "../bot";
import cfg from "../cfg";
import { DADDY } from "../consts/const";
import { deleteMessage } from "../helpers/deleteMessage";
import { insertMessageTemplate } from "../helpers/insertMessageTemplates";
import { isFromAdmin } from "../helpers/isFromAdmin";
import { getMetadataDot } from "../helpers/metadata";
import { prepareStringForMarkdown } from "../helpers/prepareStringForMarkdown";
import restrictMember from "../helpers/restrictMember";
import { sendReason } from "../helpers/sendMessage";
import translate from "../helpers/translate";
import { createDetector } from "../detection";
import { ruWords } from "../dictionary";
import type { GroupTextContext } from "../types/context";
import { getRandomInRange } from "../utils/getRandomInRange";
import { markColdStart, startTimer } from "../utils/perfMetrics";
import MessageStats from "../utils/messageStats";
import redis from "../db/redis";
import moment from "moment";
import getUserNameLink from "../utils/getUsernameLink";

moment.locale("uk");

const ADV_TEXT: string[] = [`<a href="https://t.me/DecolonizationUkraine/23911">деколонізація</a>`];

const detect = createDetector({ words: ruWords });

// Helpers
function getMessageText(message: Message) {
    return (message.text ?? message.caption)?.toLowerCase() ?? "";
}

// Logic
export async function textHandler(ctx: GroupTextContext): Promise<boolean> {
    const chatSettings = ctx.chat.settings;

    let messageText: string = getMessageText(ctx.msg);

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

    if (cfg.HEART_REACTION_USER_IDS.includes(ctx.msg.from.id)) ctx.react("❤").catch((e) => {});

    const author = cfg.AUTHOR_USERNAME?.toLowerCase();
    if (author) {
        if (messageText === `@${author}`) void ctx.react("❤").catch((e) => {});
        if (messageText.includes(author)) ctx.react("👀").catch((e) => {});
    }

    // Not part of the language filter, so checked before its settings. Admins are exempt the same way.
    if (
        chatSettings?.del_fake_username &&
        isFakeUsername(ctx.msg) &&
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

        delAndReply(ctx, await getDeleteReasonMessage(ctx, verdict.words)).catch(() =>
            console.log("Can`t delete msg or sent reply"),
        );

        MessageStats.count_del_msg();

        log(ctx, verdict.text, verdict.words);
        return true;
    }

    if (getMessageText(ctx.msg).includes("weep.world")) {
        ctx.deleteMessage().catch((e) => {});
        return true;
    }
    return false;
}

async function delAndReply(ctx: GroupTextContext, reply: string) {
    if (ctx.chat.settings?.reply_send) {
        if (ctx.chat.settings.moderation_buttons) {
            await sendReason(
                ctx.msg.message_id,
                ctx,
                reply,
                ctx.chat.settings.reply_remove,
                ctx.chat.settings.reply_ttl,
                true,
            );
        } else {
            await sendReason(
                ctx.msg.message_id,
                ctx,
                reply,
                ctx.chat.settings.reply_remove,
                ctx.chat.settings.reply_ttl,
                false,
            );
        }
    }

    if (ctx.chat.settings?.ru_remove) {
        deleteMessage(BigInt(ctx.chat.id), ctx.msg.message_id);
    }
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
                reply = reply.replace(/%REASON_UK%/g, await translate(reason));
            } else {
                reply = reply.replace(/%REASON_UK%/g, getReasonGoogleTranslateLink(reason));
            }
        } catch (error) {
            reply = reply.replace(/%REASON_UK%/g, getReasonGoogleTranslateLink(reason));
        }
    }

    // if (cfg.ADV_TEXT.get !== undefined) {
    //     reply += `\n\n${cfg.ADV_TEXT}`;
    // }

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

    console.log(log_message);
    bot.api
        .sendMessage(DADDY, prepareStringForMarkdown(log_message), {
            parse_mode: "Markdown",
        })
        .catch(() => console.log("Can`t send deleted message log"));
}

function isFakeUsername(msg: Message) {
    const entities = msg.entities ?? msg.caption_entities;
    if (!entities) return false;
    for (const entity of entities) {
        if (entity.type === "text_link") {
            const text = (msg.text ?? msg.caption)?.slice(entity.offset, entity.offset + 1);
            if (text === "@") return true;
        }
    }

    return false;
}

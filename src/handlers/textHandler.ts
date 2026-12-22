import type { Message } from "@grammyjs/types";
import { bot } from "../bot";
import cfg from "../cfg";
import { DADDY } from "../consts/const";
import LANG_LETTERS from "../consts/langLetters";
import { deleteMessage } from "../helpers/deleteMessage";
import { insertMessageTemplate } from "../helpers/insertMessageTemplates";
import { isFromAdmin } from "../helpers/isFromAdmin";
import isHasLetters from "../helpers/isHasLangLetters";
import { getMetadataDot } from "../helpers/metadata";
import { prepareStringForMarkdown } from "../helpers/prepareStringForMarkdown";
import restrictMember from "../helpers/restrictMember";
import { sendReason } from "../helpers/sendMessage";
import translate from "../helpers/translate";
import { translitToCyrillic } from "../helpers/translitToCyrillic";
import { ruWords } from "../trie/ruWords";
import type { GroupTextContext } from "../types/context";
import type { ChatSettings } from "../types/settings";
import { getRandomInRange } from "../utils/getRandomInRange";
import { markColdStart, startTimer } from "../utils/perfMetrics";
import MessageStats from "../utils/messageStats";
import redis from "../db/redis";
import moment from "moment";
import getUserNameLink from "../utils/getUsernameLink";

moment.locale("uk");

const RU_PREPOSITIONS = ["и", "с", "к"] as const;
const RU_PREPOSITIONS_SET = new Set(RU_PREPOSITIONS);
const HOHOL_RESTRICTED = ["хохл", "хохол", "хахл"] as const;
const SPACE_CHARACTERS = ["ᅠ", " ", " ", " ", " ", " ", " ", " ", " ", " ", " ", "　"];
const ADV_TEXT: string[] = [`<a href="https://t.me/DecolonizationUkraine/23911">деколонізація</a>`];

// Helpers
// All entries are single characters, so a character class matches exactly what the "a|b|c" alternation did.
const SPACE_CHARACTERS_REGEXP = new RegExp(`[${SPACE_CHARACTERS.join("")}]`, "g");

function fixSpaces(str: string) {
    return str.replace(SPACE_CHARACTERS_REGEXP, " ");
}

function breakLineToSpaces(str: string) {
    return str.replace(/(\r\n|\r|\n)/g, " ");
}

function getMessageText(message: Message) {
    return (message.text ?? message.caption)?.toLowerCase() ?? "";
}

// A "..." quote (a doubled "" inside does not end it) or a «...» quote without other guillemets inside.
// Non-greedy per pair, so text between two quotes is kept; repeated until nothing changes to peel nested «...«...»...».
const QUOTED_REGEXP = /"(?:""|[^"])*"|«[^«»]*»/g;

function removeQuoted(text: string) {
    let prev: string;
    do {
        prev = text;
        text = text.replace(QUOTED_REGEXP, " ");
    } while (text !== prev);
    return text;
}

function removeSsmile(text: string) {
    // Only a "с" that is not part of a word: "сейчас)" is not a smile.
    return text.replace(/:с(?!\p{L})|(?<!\p{L})с[:)]/giu, " ");
}

function removeUsernames(text: string) {
    // C# / C++ typed with a Cyrillic "С" would leave "с" behind as a Russian preposition.
    // The text is already lowercased here, so match the lowercase "с".
    return text.replace(/@\w*/g, " ").replaceAll("с#", " ").replaceAll("с++", " ");
}

// A link runs until the next whitespace.
const URL_REGEXP = /\bhttps?:\/\/\S+|\bt\.me\/\S+|\bwww\.\S+/g;

function removeURL(text: string) {
    return text.replace(URL_REGEXP, " ");
}

function removeCopyrightSymbol(text: string) {
    return text.replace(/\(с\)/gi, " ");
}

function removeApostrophe(text: string) {
    return text.replace(/[`']/g, "");
}

// A word is a run of digits, letters, "+" or "-". Same words as replacing every other character
// with a space and splitting on whitespace, in one pass. Keep the "i" flag: with "u" it makes
// characters that case-fold to a letter (U+0345) count as letters, as the old replace() did.
const WORD_REGEXP = /[\d\p{L}+\-]+/giu;

function getArrayOfUniqueMsgWords(message: string) {
    return [
        ...new Set(
            removeURL(removeUsernames(removeApostrophe(breakLineToSpaces(message)))).match(
                WORD_REGEXP,
            ),
        ),
    ];
}

const pipe =
    (...fns: Function[]) =>
    (x: any) =>
        fns.reduce((v, f) => f(v), x);

function cleanForPreposition(message: string) {
    return pipe(removeSsmile, removeCopyrightSymbol, removeVillageNames)(message);
}

function removeVillageNames(message: string) {
    // eg с.Боярка
    return message.replace(/с\.\p{Script=Cyrillic}+/giu, " ");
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

    messageText = fixSpaces(messageText);

    if (chatSettings.ru_translit) {
        messageText = messageText.replace(/ьı/g, "ы");
    }

    if (chatSettings.ru_preposition) {
        messageText = cleanForPreposition(messageText);
    }

    if (chatSettings.ignore_quoted) {
        messageText = removeQuoted(messageText);
    }

    if (messageText.length === 0) {
        stopTimer();
        return false;
    }

    if (langLettersChecks(chatSettings, messageText)) {
        stopTimer();
        return false;
    }

    const messageUniqueWords: string[] = getArrayOfUniqueMsgWords(messageText);

    let RU_WORDS_IN_MESSAGE: Set<string> = new Set();

    addRuWordsFromMessage(chatSettings, messageText, messageUniqueWords, RU_WORDS_IN_MESSAGE);

    if (
        chatSettings.ru_preposition &&
        !(chatSettings.ignore_preposition_if_ua_letters && isHasLetters.UK_LETTERS(messageText))
    ) {
        addRuPrepositions(messageUniqueWords, RU_WORDS_IN_MESSAGE);
    }

    if (chatSettings.restrict_hohol) {
        addHoholWords(messageUniqueWords, RU_WORDS_IN_MESSAGE);
    }

    if (
        chatSettings.ru_translit &&
        chatSettings.ru_vocabulary &&
        !isAboveThreshold(messageUniqueWords.length, RU_WORDS_IN_MESSAGE.size, chatSettings)
    ) {
        addRuWordsFromMessage_trie(translitToCyrillic(messageUniqueWords), RU_WORDS_IN_MESSAGE);
    }

    const isRu = isAboveThreshold(
        messageUniqueWords.length,
        RU_WORDS_IN_MESSAGE.size,
        chatSettings,
    );
    stopTimer();

    if (isRu) {
        restrictMember.settings_based(ctx);

        delAndReply(ctx, await getDeleteReasonMessage(ctx, RU_WORDS_IN_MESSAGE)).catch(() =>
            console.log("Can`t delete msg or sent reply"),
        );

        MessageStats.count_del_msg();

        log(ctx, messageText, RU_WORDS_IN_MESSAGE);
        return true;
    }

    if (getMessageText(ctx.msg).includes("weep.world")) {
        ctx.deleteMessage().catch((e) => {});
        return true;
    }
    return false;
}

function langLettersChecks(chatSettings: ChatSettings, text: string) {
    if (chatSettings.ignore_ua_letters && isHasLetters.UK_LETTERS(text)) {
        return true;
    }

    if (chatSettings.ignore_bel_letters && isHasLetters.BEL_LETTERS(text)) {
        return true;
    }

    if (chatSettings.ignore_pol_letters && isHasLetters.POL_LETTERS(text)) {
        return true;
    }

    if (chatSettings.ignore_cze_letters && isHasLetters.CZE_LETTERS(text)) {
        return true;
    }

    return false;
}

function isAboveThreshold(
    amountOfUniqueWords: number,
    amountOfDetected: number,
    chatSettings: ChatSettings,
) {
    switch (chatSettings.ru_threshold_type) {
        case "number":
            return amountOfDetected >= chatSettings.ru_threshold;

        case "percent":
            return (amountOfDetected / amountOfUniqueWords) * 100 >= chatSettings.ru_threshold;

        default:
            return false;
    }
}

function addRuPrepositions(messageWords: string[], ru_words: Set<string>) {
    messageWords.forEach((word, index) => {
        if (isPreposition(messageWords, index)) ru_words.add(word);
    });
}

function addHoholWords(messageWords: string[], ru_words: Set<string>) {
    messageWords.forEach((word) => {
        if (HOHOL_RESTRICTED.some((s) => word.startsWith(s))) {
            ru_words.add(word);
        }
    });
}

function addRuWordsFromMessage(
    chatSettings: ChatSettings,
    messageText: string,
    messageWords: string[],
    ru_words: Set<string>,
) {
    // Words are cut out of messageText, so if the text has no Russian letters, no word has.
    if (isHasLetters.RU_LETTERS(messageText)) addRuWordsFromMessage_letter(messageWords, ru_words);

    if (!chatSettings.ru_vocabulary) return;
    addRuWordsFromMessage_trie(messageWords, ru_words);
}

function addRuWordsFromMessage_letter(messageWords: string[], ru_words: Set<string>) {
    messageWords.forEach((word) => {
        if (LANG_LETTERS.RU_LETTERS.some((l) => word.indexOf(l) !== -1)) {
            ru_words.add(word);
        }
    });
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

async function getDeleteReasonMessage(ctx: GroupTextContext, RU_WORDS_IN_MESSAGE: Set<string>) {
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

function isPreposition(messageWords: string[], index: number) {
    // A letter that is the whole message is left alone.
    if (messageWords.length === 1 || messageWords[index].length !== 1) return false;

    // false if previous or next word 1 letter length
    if (messageWords.at(index + 1)?.length === 1 || messageWords[index - 1]?.length === 1)
        return false;

    //The exception for the case is when each letter in the word is
    //written through space or it is the letter "K" for thousand / letter "C" for seconds
    if (["к", "с"].includes(messageWords[index])) {
        if (!isNaN(parseInt(messageWords[index - 1] ?? ""))) return false;
    }

    return RU_PREPOSITIONS_SET.has(messageWords[index] as (typeof RU_PREPOSITIONS)[number]);
}

function addRuWordsFromMessage_trie(messageWords: string[], ru_words: Set<string>) {
    messageWords.forEach((w) => {
        if (ruWords.has(w)) ru_words.add(w);
    });
}

function log(ctx: GroupTextContext, messageText: string, RU_WORDS_IN_MESSAGE: Set<string>) {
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

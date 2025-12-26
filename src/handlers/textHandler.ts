import type { Message } from "@grammyjs/types";
import { bot } from "../bot";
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
import { trie } from "../trie/trie";
import type { GroupTextContext } from "../types/context";
import type { ChatSettings } from "../types/settings";
import { getRandomInRange } from "../utils/getRandomInRange";
import MessageStats from "../utils/messageStats";
import redis from "../db/redis";
import moment from "moment";

moment.locale("uk");

const RU_PREPOSITIONS = ["и", "с", "к"] as const;
const RU_PREPOSITIONS_SET = new Set(RU_PREPOSITIONS);
const HOHOL_RESTRICTED = ["хохл", "хохол", "хахл"] as const;
const SPACE_CHARACTERS = ["ᅠ", " ", " ", " ", " ", " ", " ", " ", " ", " ", " ", "　"];
const ADV_TEXT: string[] = [
    `<a href="https://send.monobank.ua/jar/9rVHpkszfZ">донат</a> | <a href="https://t.me/DecolonizationUkraine/23911">деколонізація</a>`,
];

// Helpers
function fixSpaces(str: string) {
    return str.replace(new RegExp(SPACE_CHARACTERS.join("|"), "g"), " ");
}

function breakLineToSpaces(str: string) {
    return str.replace(/(\r\n|\r|\n)/g, " ");
}

function getMessageText(message: Message) {
    return (message.text ?? message.caption)?.toLowerCase() ?? "";
}

function removeQuoted(text: string) {
    return text.replace(/["«]((?:""|[^"])*)["»]/g, "");
}

function removeSsmile(text: string) {
    return text.replace(/:с|с:|с\)/gi, " ");
}

function removeUsernames(text: string) {
    //fck
    return text.replace(/@\w*/g, " ").replaceAll("С#", "").replaceAll("С++", "");
}

const URLRegExp = `(?:https?):/[\\w/$.?#].[\w/.]*|t.me/[\w/]+|www.[\w./]+`;

function removeURL(text: string) {
    return text.replace(RegExp(URLRegExp, "g"), " ");
}

function removeCopyrightSymbol(text: string) {
    return text.replace(/\(с\)/gi, " ");
}

function removeApostrophe(text: string) {
    return text.replace(/[`']/g, "");
}

function removeAllButLettersNumsSpaces(text: string) {
    return text.replace(/[^\d\p{L}+\-\s]/giu, " ");
}

function getArrayOfUniqueMsgWords(message: string) {
    return [
        ...new Set(
            removeAllButLettersNumsSpaces(
                removeURL(removeUsernames(removeApostrophe(breakLineToSpaces(message))))
            ).match(/\S+/g)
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
    return message.replace(/с\.[\u0410-\u042F]+/gi, " ");
}

const HEART_REACTION_USER_IDS = [1000000502];

// Logic
export async function textHandler(ctx: GroupTextContext) {
    const chatSettings = ctx.chat.settings;

    let messageText: string = getMessageText(ctx.msg);

    // MEMES

    if (chatSettings.slow_mode && chatSettings.slow_mode_minutes > 0) {
        const isRestricted = await redis.slow_isUserRestricted(Number(ctx.chat.id), Number(ctx.from.id));
        if (isRestricted) {
            ctx.deleteMessage().catch((e) => {});
            if (chatSettings.slow_mode_notification) {
                const msg = await ctx
                    .reply(
                        `⏳ Будь ласка, зачекайте перед надсиланням наступного повідомлення.\n\nВ чаті діє затримка в ${moment
                            .duration(chatSettings.slow_mode_minutes, "minutes")
                            .humanize()}.`
                    )
                    .catch((e) => {});
                setTimeout(() => {
                    if (msg) {
                        ctx.api.deleteMessage(ctx.chat.id, msg.message_id).catch((e) => {});
                    }
                }, 3500);
            }
            return true;
        } else {
            const isAdmin = await isFromAdmin(ctx);
            if (!isAdmin) await redis.slow_restrictUser(Number(ctx.chat.id), Number(ctx.from.id));
        }
    }

    if (messageText.match(/^смерть р(у|о)сні(!|.)?$/i)) {
        ctx.react("🔥").catch((e) => {});
        return false;
    }

    if (
        messageText.includes("lsr_offical_bot") ||
        ctx.msg.entities?.some((e) => e.type === "text_link" && e.url?.includes("lsr_offical_bot")) ||
        messageText.includes("://beacons.ai/")
    ) {
        ctx.deleteMessage().catch((e) => {});
        return false;
    }

    if (HEART_REACTION_USER_IDS.indexOf(ctx.msg.from.id) !== -1) ctx.react("❤").catch((e) => {});

    if (messageText === "@pvlvld") {
        void ctx.react("❤").catch((e) => {});
    }
    if (messageText.includes("pvlvld")) ctx.react("👀").catch((e) => {});

    if (!chatSettings?.ru_letters) return false;
    if (!chatSettings.ru_remove && !chatSettings.reply_send) return false;
    if (chatSettings.ignore_forward && ctx.msg.forward_origin) return false;
    if (chatSettings.ignore_admins && (await isFromAdmin(ctx))) return false;

    if (chatSettings.del_fake_username && isFakeUsername(ctx.msg)) {
        ctx.deleteMessage().catch((e) => {});
        return true;
    }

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

    if (messageText.length === 0) return false;

    const msg_letters_set = makeSet(messageText);

    if (langLettersChecks(chatSettings, msg_letters_set)) return false;

    const messageUniqueWords: string[] = getArrayOfUniqueMsgWords(messageText);

    let RU_WORDS_IN_MESSAGE: Set<string> = new Set();

    addRuWordsFromMessage(chatSettings, messageUniqueWords, RU_WORDS_IN_MESSAGE);

    if (
        chatSettings.ru_preposition &&
        !(chatSettings.ignore_preposition_if_ua_letters && isHasLetters.UK_LETTERS(msg_letters_set))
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

    if (isAboveThreshold(messageUniqueWords.length, RU_WORDS_IN_MESSAGE.size, chatSettings)) {
        restrictMember.settings_based(ctx);

        delAndReply(ctx, await getDeleteReasonMessage(ctx, RU_WORDS_IN_MESSAGE)).catch(() =>
            console.log("Can`t delete msg or sent reply")
        );

        MessageStats.count_del_msg();

        log(ctx, messageText, RU_WORDS_IN_MESSAGE);
    }

    if (ctx.msg.text?.includes("weep.world")) {
        ctx.deleteMessage().catch((e) => {});
    }
    return true;
}

function langLettersChecks(chatSettings: ChatSettings, msg_letters: Set<string>) {
    if (chatSettings.ignore_ua_letters && isHasLetters.UK_LETTERS(msg_letters)) {
        return true;
    }

    if (chatSettings.ignore_bel_letters && isHasLetters.BEL_LETTERS(msg_letters)) {
        return true;
    }

    if (chatSettings.ignore_pol_letters && isHasLetters.POL_LETTERS(msg_letters)) {
        return true;
    }

    if (chatSettings.ignore_cze_letters && isHasLetters.CZE_LETTERS(msg_letters)) {
        return true;
    }

    return false;
}

function isAboveThreshold(amountOfUniqueWords: number, amountOfDetected: number, chatSettings: ChatSettings) {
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

function addRuWordsFromMessage(chatSettings: ChatSettings, messageWords: string[], ru_words: Set<string>) {
    addRuWordsFromMessage_letter(messageWords, ru_words);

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
                true
            );
        } else {
            await sendReason(
                ctx.msg.message_id,
                ctx,
                reply,
                ctx.chat.settings.reply_remove,
                ctx.chat.settings.reply_ttl,
                false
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
        ctx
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
    return `<a href="https://translate.google.com/?&sl=ru&tl=uk&text=${reason}">${reason}]</a>`;
}

function isPreposition(messageWords: string[], index: number) {
    if (messageWords[index].length !== 1) return false;

    // false if previous or next word 1 letter length
    if (messageWords.at(index + 1)?.length === 1 || messageWords.at(index - 1)?.length === 1) return false;

    //The exception for the case is when each letter in the word is
    //written through space or it is the letter "K" for thousand / letter "C" for seconds
    if (["к", "с"].includes(messageWords[index])) {
        if (!isNaN(parseInt(messageWords.at(index - 1) ?? ""))) return false;
    }

    return RU_PREPOSITIONS_SET.has(messageWords[index] as (typeof RU_PREPOSITIONS)[number]);
}

function addRuWordsFromMessage_trie(messageWords: string[], ru_words: Set<string>) {
    messageWords.forEach((w) => {
        if (trie.lookup(w)) ru_words.add(w);
    });
}

function makeSet(data: string | string[]): Set<string> {
    const set: Set<string> = new Set();

    for (let i = 0; i < data.length; i++) {
        set.add(data.at(i) as string);
    }

    return set;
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
    if (!msg.entities) return false;
    for (const entity of msg.entities) {
        if (entity.type === "text_link") {
            const text = (msg.text ?? msg.caption)?.slice(entity.offset, entity.offset + 1);
            if (text === "@") return true;
        }
    }

    return false;
}

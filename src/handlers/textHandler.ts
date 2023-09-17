import type { Message } from '@grammyjs/types';
import type { ChatSettings } from '../types/settings';
import type { GroupTextContext } from '../types/context';
import { sendMessage } from '../helpers/sendMessage';
import { deleteMessage } from '../helpers/deleteMessage';
import { bot } from '../bot';
import { prepareStringForMarkdown } from '../helpers/prepareStringForMarkdown';
import { DADDY } from '../consts/const';
import { isFromAdmin } from '../helpers/isFromAdmin';
import { trie } from '../trie/trie';
import { translitToCyrillic } from '../helpers/translitToCyrillic';
import { insertMessageTemplate } from '../helpers/insertMessageTemplates';
import { getRandomInRange } from '../utils/getRandomInRange';
import restrictMember from '../helpers/restrictMember';
import MessageStats from '../utils/messageStats';

const UK_LETTERS = ['і', 'ї', 'є', 'ґ'] as const;
const RU_LETTERS = ['ы', 'э', 'ё', 'ъ'] as const;
const POL_LETTERS = ['ą', 'ć', 'ę', 'ł', 'ń', 'ó', 'ś', 'ź', 'ż'] as const;
const CZE_LETTERS = [
  'á',
  'č',
  'ď',
  'é',
  'ě',
  'í',
  'ň',
  'ó',
  'ř',
  'š',
  'ť',
  'ú',
  'ů',
  'ý',
  'ž',
] as const;
const BEL_LETTER = 'ў' as const;
const RU_PREPOSITIONS = ['и', 'с', 'к'] as const;
const HOHOL_RESTRICTED = ['хохл', 'хохол', 'хахл'] as const;

// Helpers
function breakLineToSpaces(str: string) {
  return str.replace(/(\r\n|\r|\n)/g, ' ');
}

function getMessageText(message: Message) {
  return (message.text || message.caption)?.toLowerCase() || '';
}

function removeQuoted(text: string) {
  return text.replace(/["«]((?:""|[^"])*)["»]/g, '');
}

function removeSsmile(text: string) {
  return text.replace(/:с|с:|с\)/gi, ' ');
}

function removeUsernames(text: string) {
  return text.replace(/@\w*/g, ' ');
}

const URLRegExp = `(?:https?):/[\\w/$.?#].[\\w/.]*|t.me/[\\w/]+|www.[\\w./]+`;

function removeURL(text: string) {
  return text.replace(RegExp(URLRegExp, 'g'), ' ');
}

function removeCopyrightSymbol(text: string) {
  return text.replace(/\(с\)/gi, ' ');
}

function removeApostrophe(text: string) {
  return text.replace(/[`']/g, '');
}

function removeAllButLettersNumsSpaces(text: string) {
  return text.replace(/[^\d\p{L}+\-\s]/giu, ' ');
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
  return pipe(removeSsmile, removeCopyrightSymbol)(message);
}

// TODO: ignore polish setting

// Logic
export async function textHandler(ctx: GroupTextContext) {
  const chatSettings = ctx.chat.settings;

  if (!chatSettings?.ru_letters) return false;
  if (!chatSettings.ru_remove && !chatSettings.reply_send) return false;
  if (chatSettings.ignore_forward && ctx.msg.forward_date) return false;
  if (chatSettings.ignore_admins && (await isFromAdmin(ctx))) return false;

  let messageText: string = getMessageText(ctx.msg);

  if (chatSettings.ru_preposition) {
    messageText = cleanForPreposition(messageText);
  }

  if (chatSettings.ignore_quoted) {
    messageText = removeQuoted(messageText);
  }

  if (messageText.length === 0) return false;

  const message_letters_set = makeSet(messageText);

  if (chatSettings.ignore_bel_letters) {
    if (message_letters_set.has(BEL_LETTER)) return false;
  }

  if (chatSettings.ignore_pol_letters) {
    if (POL_LETTERS.some((l) => message_letters_set.has(l))) return false;
  }

  if (chatSettings.ignore_cze_letters) {
    if (CZE_LETTERS.some((l) => message_letters_set.has(l))) return false;
  }

  const messageUniqueWords: string[] = getArrayOfUniqueMsgWords(messageText);

  let RU_WORDS_IN_MESSAGE: string[] = findRuWordInMessage(
    chatSettings,
    messageUniqueWords
  );

  if (chatSettings.ru_preposition) {
    RU_WORDS_IN_MESSAGE.push(...findRuPrepositions(messageUniqueWords));
  }

  if (
    chatSettings.ignore_ua_letters ||
    chatSettings.ignore_preposition_if_ua_letters
  ) {
    const has_ua_letters = checkForUaLetters(message_letters_set);

    if (chatSettings.ignore_ua_letters && has_ua_letters) return false;

    if (
      chatSettings.ru_preposition &&
      chatSettings.ignore_preposition_if_ua_letters &&
      has_ua_letters
    ) {
      RU_WORDS_IN_MESSAGE = RU_WORDS_IN_MESSAGE.filter(
        (word) =>
          RU_PREPOSITIONS.indexOf(word as (typeof RU_PREPOSITIONS)[number]) ===
          -1
      );
    }
  }

  if (chatSettings.restrict_hohol) {
    RU_WORDS_IN_MESSAGE.push(...findHoholWords(messageUniqueWords));
  }

  if (
    chatSettings.ru_translit &&
    chatSettings.ru_vocabulary &&
    !isAboveThreshold(
      messageUniqueWords.length,
      RU_WORDS_IN_MESSAGE.length,
      chatSettings
    )
  ) {
    RU_WORDS_IN_MESSAGE.push(
      ...getRuWordsFromMessage_trie(translitToCyrillic(messageUniqueWords))
    );
  }

  if (
    isAboveThreshold(
      messageUniqueWords.length,
      RU_WORDS_IN_MESSAGE.length,
      chatSettings
    )
  ) {
    restrictMember.settings_based(ctx);

    delAndReply(ctx, getDeleteReasonMessage(ctx, RU_WORDS_IN_MESSAGE)).catch(
      () => console.log('Can`t delete msg or sent reply')
    );

    MessageStats.count_del_msg();

    log(ctx, messageText, RU_WORDS_IN_MESSAGE);
  }

  return true;
}

function isAboveThreshold(
  amountOfUniqueWords: number,
  amountOfDetected: number,
  chatSettings: ChatSettings
) {
  switch (chatSettings.ru_threshold_type) {
    case 'number':
      return amountOfDetected >= chatSettings.ru_threshold;

    case 'percent':
      return (
        (amountOfDetected / amountOfUniqueWords) * 100 >=
        chatSettings.ru_threshold
      );

    default:
      return false;
  }
}

function findRuPrepositions(messageWords: string[]) {
  return messageWords.filter(
    (word, index) =>
      word.length === 1 &&
      RU_PREPOSITIONS.indexOf(word as (typeof RU_PREPOSITIONS)[number]) !==
        -1 &&
      isPreposition(messageWords, index)
  );
}

function findHoholWords(messageWords: string[]) {
  return messageWords.filter(
    (word) =>
      word.startsWith(HOHOL_RESTRICTED[0]) ||
      word.startsWith(HOHOL_RESTRICTED[1]) ||
      word.startsWith(HOHOL_RESTRICTED[2])
  );
}

function findRuWordInMessage(
  chatSettings: ChatSettings,
  messageWords: string[]
) {
  let RU_WORDS_IN_MESSAGE = getRuWordsFromMessage_letter(messageWords);

  if (!chatSettings.ru_vocabulary) return RU_WORDS_IN_MESSAGE;
  if (
    isAboveThreshold(
      messageWords.length,
      RU_WORDS_IN_MESSAGE.length,
      chatSettings
    )
  )
    return RU_WORDS_IN_MESSAGE;

  RU_WORDS_IN_MESSAGE.push(...getRuWordsFromMessage_trie(messageWords));

  return RU_WORDS_IN_MESSAGE;
}

function getRuWordsFromMessage_letter(messageWords: string[]) {
  return messageWords.filter((word) =>
    RU_LETTERS.some((letter) => word.indexOf(letter) !== -1)
  );
}

async function delAndReply(ctx: GroupTextContext, reply: string) {
  if (ctx.chat.settings?.reply_send) {
    await sendMessage(
      ctx.msg.message_id,
      ctx.chat,
      reply,
      ctx.chat.settings.reply_remove,
      ctx.chat.settings.reply_ttl
    );
  }

  if (ctx.chat.settings?.ru_remove) {
    deleteMessage(BigInt(ctx.chat.id), ctx.msg.message_id);
  }
}

function getDeleteReasonMessage(
  ctx: GroupTextContext,
  RU_WORDS_IN_MESSAGE: string[]
) {
  // Truncate the array if it has more than 5 elements.
  if (RU_WORDS_IN_MESSAGE.length > 5) RU_WORDS_IN_MESSAGE.length = 5;

  const ruWordsString = RU_WORDS_IN_MESSAGE.join(', ');
  const reason = `«${
    ruWordsString.length < 50
      ? ruWordsString
      : ruWordsString.substring(0, 49) + '...'
  }»`;

  let reply = insertMessageTemplate(
    ctx.chat.settings.reply_msg[
      getRandomInRange(0, ctx.chat.settings.reply_msg.length - 1)
    ],
    ctx
  );

  if (ctx.chat.id === -1001669725265) {
    reply += '\n\nПричина: Тому що іди нахуй, от чому!'; // exclusive feature
  } else {
    reply = reply.replace(/%REASON%/g, reason);
  }
  return reply;
}

function checkForUaLetters(letters: Set<string>) {
  for (const letter of UK_LETTERS) {
    if (letters.has(letter)) return true;
  }

  return false;
}

//TODO: fn nextLetterIs instead a lot of the vars
function isPreposition(messageWords: string[], index: number) {
  // Hell code
  const isItFirstWord = index === 0;
  const isItLastWord = messageWords.length === index + 1;
  const isPreviousWordOneLetter = isItFirstWord
    ? false
    : messageWords[index - 1].length === 1;
  const isNextWordOneLetter = isItLastWord
    ? false
    : messageWords[index + 1].length === 1;
  const isItK = messageWords[index] === 'к';
  const isItS = messageWords[index] === 'с';
  const isItNextToNumber = isItFirstWord
    ? false
    : !isNaN(parseInt(messageWords[index - 1]));

  //The exception for the case is when each letter in the word is
  //written through space or it is the letter "K" for thousand / letter "C" for seconds
  if (
    isPreviousWordOneLetter ||
    isNextWordOneLetter ||
    ((isItK || isItS) && isItNextToNumber)
  )
    return false;

  return true;
}

function getRuWordsFromMessage_trie(messageWords: string[]) {
  return messageWords.filter((word) => trie.lookup(word));
}

function makeSet(data: string | string[]): Set<string> {
  const set: Set<string> = new Set();

  for (let i = 0; i < data.length; i++) {
    set.add(data.at(i) as string);
  }

  return set;
}

function log(
  ctx: GroupTextContext,
  messageText: string,
  RU_WORDS_IN_MESSAGE: string[]
) {
  const log_message = `
  Deleted Message:

  Chat:
    Title: ${ctx.chat.title}
    @${ctx.chat.type !== 'group' ? ctx.chat?.username : '-'}
    ID: ${ctx.chat.id}

  From:
    Name: [${ctx.from.full_name}](tg://user?id=${ctx.from.id})
    Tag: @${ctx.from?.username || '-'}
    ID: ${ctx.from.id}

  Message:
    ${messageText}
  Reason: ${RU_WORDS_IN_MESSAGE.join(', ')}`;

  console.log(log_message);
  bot.api
    .sendMessage(DADDY, prepareStringForMarkdown(log_message), {
      parse_mode: 'Markdown',
    })
    .catch(() => console.log('Can`t send deleted message log'));
}

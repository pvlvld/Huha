import type { Message } from '@grammyjs/types';
import type { ChatSettings } from '../consts/types';
import type { GroupTextContext } from '../types/context';
import { sendMessage } from '../helpers/sendMessage';
import { deleteMessage } from '../helpers/deleteMessage';
import { bot } from '../bot';
import { prepareStringForMarkdown } from '../helpers/prepareStringForMarkdown';
import * as exceptions from '../consts/exceptions';
import { DADDY } from '../consts/const';
import { isFromAdmin } from '../helpers/isFromAdmin';
import { trie } from '../trie/trie';

const Trie = require('../trie/trie-module');

if (
  !process.env.RU_WORDS ||
  !process.env.RU_LETTERS ||
  !process.env.RU_ENDS ||
  !process.env.RU_STARTS
)
  throw new Error('ruspig PATTERN must be defined');

const RU_WORDS = process.env.RU_WORDS.split('|');
const RU_LETTERS = process.env.RU_LETTERS.split('|');
const RU_ENDS = process.env.RU_ENDS.split('|');
const RU_STARTS = process.env.RU_STARTS.split('|');
const belarusian_letter = 'ў';
const ukrainian_letters = ['і', 'ї', 'є', 'ґ'];

const DEFAULT_REPLY = 'Тут спілкуються українською.';

const TRIE_WORDS: Set<string> = new Set();

// Helpers
function breakLineToSpaces(str: string) {
  return str.replace(/(\r\n|\r|\n)/g, ' ');
}

function getMessageText(message: Message) {
  return (message.text || message.caption)?.toLowerCase() || '';
}

function removeQuoted(text: string) {
  return text.replaceAll(/["«]((?:""|[^"])*)["»]/g, '');
}

function removePunctuationCharacters(text: string) {
  return text.replace(/[,\.)(:;?!*"«»]/g, ' ');
}

function removeSadSmile(text: string) {
  return text.replaceAll(/:с|с:/gi, ' ');
}

function removeCopyrightSymbol(text: string) {
  return text.replace(/\(с\)/gi, ' ');
}

function getArrayOfUniqueMsgWords(message: string) {
  return [
    ...new Set(
      removePunctuationCharacters(breakLineToSpaces(message)).match(/\S+/g)
    ),
  ];
}

const pipe =
  (...fns: Function[]) =>
  (x: any) =>
    fns.reduce((v, f) => f(v), x);

function normalizeMessage(message: string) {
  return pipe(removeSadSmile, removeCopyrightSymbol)(message);
}

// Logic
export async function textHandler(ctx: GroupTextContext) {
  const chat_id: number = ctx.chat.id;
  const chatSettings = ctx.chat.settings;

  if (!chatSettings?.ru_letters) return false;

  if (chatSettings.ignore_admins) {
    if (await isFromAdmin(ctx.msg, ctx.chat, ctx.from)) return false;
  }

  let messageText: string = normalizeMessage(getMessageText(ctx.msg));

  if (chatSettings.ignore_quoted) {
    messageText = removeQuoted(messageText);
  }

  if (messageText.length === 0) return false;

  if (chatSettings.ignore_bel_letters) {
    if (messageText.includes(belarusian_letter)) return false;
  }

  const messageUniqueWords: string[] = getArrayOfUniqueMsgWords(messageText);
  trieAnalysis(messageUniqueWords);

  const deleteReason: string = findRuWordInMessage(
    chatSettings,
    messageUniqueWords
  );

  if (
    chatSettings.ignore_ua_letters ||
    chatSettings.ignore_preposition_if_ua_letters
  ) {
    const has_ua_letters = checkForUaLetters(messageText);

    if (chatSettings.ignore_ua_letters && has_ua_letters) return false;

    if (chatSettings.ignore_preposition_if_ua_letters && has_ua_letters) {
      if (['с', 'к'].includes(deleteReason)) return false;
    }
  }

  if (deleteReason) {
    delAndReply(ctx, getDeleteReasonMessage(chat_id, deleteReason));
  }

  // exclusive check for Хочу гратия - Перехочеш!
  if (
    chat_id === -1001603051049 &&
    !deleteReason &&
    messageText.includes('.com/@hochuhratysya')
  ) {
    ctx.deleteMessage();
  }
  if (deleteReason) log(ctx, messageText, deleteReason);
  return true;
}

function findRuWordInMessage(
  chatSettings: ChatSettings,
  messageWords: string[]
): string {
  let deleteReason = getRuWordFromMessage_letter(messageWords);
  if (deleteReason) return deleteReason;
  if (!chatSettings.ru_pattern) return '';

  deleteReason = getRuWordFromMessage_pattern(messageWords);
  if (deleteReason) return deleteReason;
  if (!chatSettings.ru_vocabulary) return '';

  return getRuWordFromMessage_trie(messageWords);
}

// TODO: optimize by cutting infected by ruzzian letter word from the string message
function getRuWordFromMessage_letter(words: string[]) {
  for (let ru_letter of RU_LETTERS) {
    for (const word of words) {
      if (word.indexOf(ru_letter) !== -1) return word;
    }
  }
  return '';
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
    deleteMessage(ctx.chat.id, ctx.msg.message_id);
  }
}

function getDeleteReasonMessage(chat_id: number, ruWordInMessage: string) {
  const reasonPart = `\n\nПричина: «${ruWordInMessage}».`;
  let reply = DEFAULT_REPLY;
  if (chat_id === -1001669725265) {
    reply += '\n\nПричина: Тому що іди нахуй, от чому!'; // exclusive feature
  } else {
    reply += reasonPart;
  }
  return reply;
}

export function getRuWordFromMessage_pattern(messageWords: string[]): string {
  for (let i = 0; i < messageWords.length; i++) {
    const result =
      checkForRuEnds(messageWords[i]) ||
      checkForRuWords(messageWords, i) ||
      checkForRuStarts(messageWords[i]);
    if (result) return result;
  }
  return '';
}

function checkForUaLetters(message: string) {
  for (const letter of ukrainian_letters) {
    if (message.includes(letter)) return true;
  }
  return false;
}

function checkForRuEnds(word: string) {
  if (word.length <= 3) return '';
  for (let ru_end of RU_ENDS) {
    if (word.endsWith(ru_end)) {
      if (isExceptionEnd(word, ru_end)) continue;
      return word;
    }
  }
  return '';
}

function checkForRuStarts(word: string) {
  if (word.length <= 3 || checkForUaLetters(word)) return '';
  for (const ru_start of RU_STARTS) {
    if (!word.startsWith(ru_start)) continue;
    if (isExceptionStart(word)) return '';
    return word;
  }
  return '';
}

const egoEndExceptions = exceptions.egoEnd;
const oeEndExceptions = exceptions.oeEnd;
const nojEndExceptions = exceptions.nojEnd;
const ejsaEndExceptions = exceptions.ejsaEnd;
const ycEndExceptions = exceptions.ycEnd;
const sheiEndExceptions = exceptions.sheiEnd;
const aiaEndExceptions = exceptions.aiaEnd;
const yStartExceptions = exceptions.yStart;

function isExceptionEnd(word: string, ru_end: string) {
  switch (ru_end) {
    case 'ии':
      if (word.at(-3) === 'и') return true;
      break;
    case 'ее':
      if (word.at(-3) === 'е') return true;
      break;
    case 'ают':
      if (word.at(-4) === 'к') return true;
      break;
    case 'мя':
      if (word === 'імя') return true;
      break;
    case 'ная':
      if (word === 'кустаная') return true;
      break;
    case 'олько':
      if (word === 'колько') return true;
      break;
    case 'ной':
      if (nojEndExceptions.includes(word)) return true;
      break;
    case 'его':
      if (egoEndExceptions.includes(word)) return true;
      break;
    case 'ое':
      if (oeEndExceptions.includes(word)) return true;
      break;
    case 'ейся':
      if (ejsaEndExceptions.includes(word)) return true;
      break;
    case 'иц':
      if (ycEndExceptions.includes(word)) return true;
      break;
    case 'шей':
      if (sheiEndExceptions.includes(word)) return true;
      break;
    case 'ая':
      if (checkForUaLetters(word) && !checkForUaLetters(word)) return false;
      if (aiaEndExceptions.includes(word)) return true;
      break;
  }
  return false;
}

function isExceptionStart(word: string) {
  return (
    yStartExceptions.includes(word) ||
    word.includes('ихи') ||
    checkForUaLetters(word)
  );
}

function checkForRuWords(messageWords: string[], index: number) {
  // Hell code
  const isItFirstWord = index === 0;
  const isItLastWord = messageWords.length === index + 1;
  const isItOneLetter = messageWords[index].length === 1;
  const isPreviousWordOneLetter = isItFirstWord
    ? false
    : messageWords[index - 1].length === 1;
  const isNextWordOneLetter = isItLastWord
    ? false
    : messageWords[index + 1].length === 1;
  const isItK = messageWords[index] === 'к';
  const isItNextToNumber = isItFirstWord
    ? false
    : !isNaN(parseInt(messageWords[index - 1]));

  for (let ru_word of RU_WORDS) {
    if (messageWords[index] !== ru_word) continue;
    //The exception for the case is when each letter in the word is
    //written through space or it is the letter "K" for thousand.
    if (
      isItOneLetter &&
      (isPreviousWordOneLetter ||
        isNextWordOneLetter ||
        (isItK && isItNextToNumber))
    )
      continue;

    return messageWords[index];
  }
  return '';
}

function getRuWordFromMessage_trie(messageWords: string[]): string {
  for (let word of messageWords) {
    if (trie.lookup(word)) {
      return word;
    }
  }
  return '';
}

function trieAnalysis(messageUniqueWords: string[]) {
  messageUniqueWords.forEach((word) => {
    if (trie.lookup(word)) TRIE_WORDS.add(word);
  });
  if (TRIE_WORDS.size < 5) return;
  bot.api.sendMessage(DADDY, `TRIE WORDS:\n${[...TRIE_WORDS]}`, {
    parse_mode: 'Markdown',
  });
  TRIE_WORDS.clear();
}

function log(
  ctx: GroupTextContext,
  messageText: string,
  pattern_element: string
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
  Reason: ${pattern_element}`;

  console.log(log_message);
  bot.api.sendMessage(DADDY, prepareStringForMarkdown(log_message), {
    parse_mode: 'Markdown',
  });
}

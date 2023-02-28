import { Message } from '@grammyjs/types';
import { ChatTypeContext, Context, Filter } from 'grammy';
import { sendMessage } from '../helpers//sendMessage';
import { deleteMessage } from '../commands/deleteMessage';
import { errorHandler } from './errorHandler';
import { bot } from '../bot';
import { prepareStringForMarkdown } from '../helpers/prepareStringForMarkdown';
import { getWords } from '../trie/getWords';
import Cache from '../utils/cache';
import { getChatSettingsParam } from '../helpers/chatSettings';
const Trie = require('../trie/trie-module');

type GroupTextContext = Filter<
  ChatTypeContext<Context, 'group' | 'supergroup'>,
  ':text' | 'edited_message:text'
>;

if (
  !process.env.RU_WORDS ||
  !process.env.RU_LETTERS ||
  !process.env.RU_ENDS ||
  !process.env.RU_STARTS
)
  throw new Error('ruspig PATTERN must be defined');

const trie = new Trie(getWords());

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
    Name: [${ctx.from.first_name}${ctx.from?.last_name || ''}](tg://user?id=${
    ctx.from.id
  })
    Tag: @${ctx.from?.username || '-'}
    ID: ${ctx.from.id}

  Message:
    ${messageText}
  Reason: ${pattern_element}`;

  console.log(log_message);
  bot.api.sendMessage(bot.daddy, prepareStringForMarkdown(log_message), {
    parse_mode: 'Markdown',
  });
}

function getArrayOfUniqueMsgWords(message: string) {
  return [...new Set(breakLineToSpaces(message).split(/,+|\s+/))];
}

// Logic
export async function textHandler(ctx: GroupTextContext) {
  let messageText = removeQuoted(getMessageText(ctx.msg));
  if (messageText.length < 2) return;
  if (
    ctx.chat.id === -1001000000504 &&
    (messageText.includes(belarusian_letter) || checkForUaLetters(messageText))
  )
    return;
  if (ctx.chat.id === -1001603051049) return; // Exception

  const messageUniqueWords = getArrayOfUniqueMsgWords(messageText);

  let included_pattern = getIncludedPattern_arr(messageUniqueWords);

  const trie_check = getIncludedPattern_trie(messageUniqueWords);
  if (!included_pattern) {
    trieAnalysis(messageUniqueWords);
  }

  if (!included_pattern) {
    if (await getChatSettingsParam(ctx.chat.id, 'ru_vocabulary')) {
      included_pattern = trie_check;
    }

    // exclusive check for Хочу гратия - Перехочеш!
    if (
      ctx.chat.id === -1001603051049 &&
      messageText.includes('.com/@hochuhratysya')
    ) {
      ctx.deleteMessage();
    }
    return;
  }

  const reply = getDeleteReasonMessage(ctx.chat.id, included_pattern);

  await sendMessage(ctx.msg.message_id, ctx.chat, reply).catch((err) =>
    errorHandler(err, ctx.chat, textHandler.name)
  );
  deleteMessage(ctx).catch((err) =>
    errorHandler(err, ctx.chat, textHandler.name)
  );
  log(ctx, messageText, included_pattern);
}

function getDeleteReasonMessage(chat_id: number, included_pattern: string) {
  const reasonPart = `\n\nПричина видалення: «${included_pattern}».`;
  let reply = DEFAULT_REPLY;
  if (chat_id - 1001669725265) {
    reply += '\n\nПричина видалення: Тому що іди нахуй, от чому!'; // exclusive feature
  } else {
    reply += reasonPart;
  }
  return reply;
}

export function getIncludedPattern_arr(messageWords: string[]): string {
  for (let i = 0; i < messageWords.length; i++) {
    const result =
      checkForRuLetters(messageWords[i]) ||
      checkForRuEnds(messageWords[i]) ||
      checkForRuWords(messageWords, i) ||
      checkForRuStarts(messageWords[i]);
    if (!!result) return result;
  }
  return '';
}

function checkForRuLetters(word: string) {
  for (let ru_letter of RU_LETTERS) {
    if (word.indexOf(ru_letter) !== -1) {
      return word;
    }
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

const egoEndExceptions = ['его', 'освего', 'лего'];
const oeEndExceptions = ['алое', 'каланхое', 'каное', 'рое', 'пое'];
const nojEndExceptions = ['параной', 'ханой', 'різной'];
const ejsaEndExceptions = [
  'відклейся',
  'заклейся',
  'клейся',
  'наклейся',
  'обклейся',
  'приклейся',
  'розклейся',
  'склейся',
];
const ycEndExceptions = ['шприц'];
const sheiEndExceptions = [
  'автосумішей',
  'вошей',
  'грошей',
  'лушей',
  'мишей',
  'сумішей',
  'траншей',
  'фальшей',
];
const aiaEndExceptions = [
  'бакая',
  'барклая',
  'бахчисарая',
  'безкрая',
  'бугая',
  'вахлая',
  'вертухая',
  'глашатая',
  'глитая',
  'горностая',
  'джедая',
  'єрмолая',
  'зграя',
  'кая',
  'кудлая',
  'кустаная',
  'мамая',
  'мая',
  'миколая',
  'минтая',
  'мужлая',
  'навзікая',
  'нагая',
  'папая',
  'поліцая',
  'самурая',
  'сипая',
  'талалая',
  'трамвая',
  'цілокрая',
  'шанхая',
  'шахрая',
];
const yStartExceptions = [
  'ибунка',
  'иверень',
  'ивилга',
  'идол',
  'идолопоклонство',
  'ижиця',
  'ижицю',
  'имберець',
  'инбирець',
  'имбир',
  'инак',
  'инако',
  'инакше',
  'инше',
  'иншак',
  'инакий',
  'инаково',
  'инаковий',
  'иначий',
  'иний',
  'инний',
  'инший',
  'инчий',
  'инякий',
  'инде',
  'индик',
  'индича',
  'индичка',
  'индиченя',
  'индичина',
  'индута',
  'иней',
  'инжир',
  'инколи',
  'инкуди',
  'иноземець',
  'иноземний',
  'иноземщина',
  'иншомовний',
  'иномовний',
  'иняк',
  'ирай',
  'ирга',
  'ирень',
  'иржа',
  'иржавина',
  'иржавий',
  'иржавець',
  'ириця',
  'ирод',
  'ирха',
  'ирховий',
  'иршаний',
  'иршанки',
  'искра',
  'искорка',
  'искорник',
  'искрити',
  'искристий',
  'искрявий',
  'иискряний',
  'искрястий',
  'искроватий',
  'игаль',
  'индюр',
  'ивина',
  'игла',
  'икавка',
  'икати',
  'илкий',
  'имбрик',
  'импет',
  'индимина',
  'инцинатий',
  'ирлець',
  'ирстенин',
  'ирстити',
  'ирстися',
  'ирститися',
  'ичвина',
];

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
      if (aiaEndExceptions.includes(word)) return true;
      break;
  }
  return false;
}

function isExceptionStart(word: string) {
  if (yStartExceptions.includes(word)) return true;
  return false;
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
    //Exception for the case when
    //every letter in the word is written through a space
    //or it letter "K" in meaning thousand.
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

function getIncludedPattern_trie(messageWords: string[]): string {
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
  bot.api.sendMessage(bot.daddy, `TRIE WORDS:\n${[...TRIE_WORDS]}`, {
    parse_mode: 'Markdown',
  });
  TRIE_WORDS.clear();
}

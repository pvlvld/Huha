import { Message } from '@grammyjs/types';
import { ChatTypeContext, Context, Filter } from 'grammy';
import { sendMessage } from '../helpers//sendMessage';
import { deleteMessage } from '../commands/deleteMessage';
import { bot } from '../bot';
import { prepareStringForMarkdown } from '../helpers/prepareStringForMarkdown';
import { getWords } from '../trie/getWords';
import { getChatSettings } from '../helpers/chatSettings';
import { ChatSettings } from '../consts/types';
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
trie.remove('');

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
  return text.replace(/[,\.:;?!]/g, ' ');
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
  return [
    ...new Set(
      removePunctuationCharacters(breakLineToSpaces(message)).match(/\S+/g)
    ),
  ];
}

// Logic
export async function textHandler(ctx: GroupTextContext) {
  const chat_id: number = ctx.chat.id;
  const chatSettings: ChatSettings = await getChatSettings(chat_id);
  if (!chatSettings.ru_letters) return;

  const messageText: string = removeQuoted(getMessageText(ctx.msg));
  if (messageText.length < 2) return;

  if (chatSettings.ignore_ua_letters) {
    if (messageText.includes(belarusian_letter)) return;
  }

  if (chatSettings.ignore_ua_letters) {
    if (checkForUaLetters(messageText)) return;
  }

  const messageUniqueWords: string[] = getArrayOfUniqueMsgWords(messageText);
  trieAnalysis(messageUniqueWords);

  const deleteReason: string = findRuWordInMessage(
    chatSettings,
    messageUniqueWords
  );
  if (deleteReason)
    delAndReply(ctx, getDeleteReasonMessage(chat_id, deleteReason));

  // exclusive check for Хочу гратия - Перехочеш!
  if (
    chat_id === -1001603051049 &&
    !deleteReason &&
    messageText.includes('.com/@hochuhratysya')
  ) {
    ctx.deleteMessage();
    return;
  }
  if (deleteReason) log(ctx, messageText, deleteReason);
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
  await sendMessage(ctx.msg.message_id, ctx.chat, reply);
  deleteMessage(ctx);
}

function getDeleteReasonMessage(chat_id: number, ruWordInMessage: string) {
  const reasonPart = `\n\nПричина видалення: «${ruWordInMessage}».`;
  let reply = DEFAULT_REPLY;
  if (chat_id === -1001669725265) {
    reply += '\n\nПричина видалення: Тому що іди нахуй, от чому!'; // exclusive feature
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
    if (!!result) return result;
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
  bot.api.sendMessage(bot.daddy, `TRIE WORDS:\n${[...TRIE_WORDS]}`, {
    parse_mode: 'Markdown',
  });
  TRIE_WORDS.clear();
}

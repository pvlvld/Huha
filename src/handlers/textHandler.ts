import { Message } from '@grammyjs/types';
import { Context } from 'grammy';
import { sendMessage } from '../helpers//sendMessage';
import { deleteMessage } from '../commands/deleteMessage';
import { errorHandler } from './errorHandler';
import { bot } from '../bot';
import { prepareStringForMarkdown } from '../helpers/prepareStringForMarkdown';
import { getWords } from '../trie/getTrie';
import Cache from '../utils/cache';
const Trie = require('../trie/trie-module');

let words = getWords();
let trie = new Trie(words);
words = [];

if (process.env.PATTERN_WORDS === undefined)
  throw new Error('ruspig PATTERN must be defined');

if (process.env.PATTERN_LETTERS === undefined)
  throw new Error('ruspig PATTERN must be defined');

if (process.env.PATTERN_ENDS === undefined)
  throw new Error('ruspig PATTERN must be defined');

const PATTERN_WORDS = process.env.PATTERN_WORDS?.split('|');
const PATTERN_LETTERS = process.env.PATTERN_LETTERS?.split('|');
const PATTERN_ENDS = process.env.PATTERN_ENDS?.split('|');

const UK_LETTERS = ['і', 'ї', 'є'];

const DEFAULT_REPLY = 'Тут спілкуються українською.';

function breakLineToSpaces(str: string) {
  return str.replace(/(\r\n|\r|\n)/g, ' ');
}

export async function textHandler(ctx: Context) {
  if (!ctx.msg || !ctx.chat) return;
  let messageText = getMessageText(ctx.msg);
  if (!messageText) return;
  const messageTextArray = breakLineToSpaces(messageText).split(/,| /);

  let included_pattern = getIncludedPattern_arr(messageTextArray);
  if (
    !included_pattern &&
    Cache.get(`${ctx.chat.id}_fullvocabulary_on`) === true
  ) {
    included_pattern = getIncludedPattern_trie(messageTextArray);
  }

  if (!included_pattern) {
    // exclusive check for Хочу гратия - Перехочеш!
    if (ctx.chat?.id === -1001610224897) {
      if (messageText.indexOf('.com/@hochuhratysya') !== -1) {
        deleteMessage(ctx).catch((err) =>
          errorHandler(err, ctx.chat, textHandler.name)
        );
      }
    }
    return;
  }

  let reply = DEFAULT_REPLY;
  reply += getDeleteReason(included_pattern);

  await sendMessage(ctx.msg, ctx.chat, reply).catch((err) =>
    errorHandler(err, ctx.chat, textHandler.name)
  );
  deleteMessage(ctx).catch((err) =>
    errorHandler(err, ctx.chat, textHandler.name)
  );
  log(ctx, messageText, included_pattern);
}

function getIncludedPattern_arr(messageArray: string[]): string | undefined {
  for (let word of messageArray) {
    for (let word_letter of PATTERN_LETTERS) {
      if (word.indexOf(word_letter) !== -1) {
        return word_letter;
      }
    }

    for (let word_ends of PATTERN_ENDS) {
      if (word.endsWith(word_ends)) {
        if (
          (word_ends === 'ии' && word.indexOf('иии') !== -1) ||
          (word_ends === 'ее' && word.indexOf('еее') !== -1) ||
          (word_ends === 'ают' && word.indexOf('кают') !== -1) ||
          (word_ends === 'мя' && word.indexOf('імя') !== -1) ||
          (word_ends === 'олько' && word === 'кустаная') ||
          (word_ends === 'ная' && word === 'колько') ||
          (word_ends === 'ной' && (word === 'параной' || word === 'ханой')) ||
          (word_ends === 'его' && (word === 'его' || word === 'освего')) ||
          (word_ends === 'ое' &&
            (word === 'алое' ||
              word === 'каланхое' ||
              word === 'каное' ||
              word === 'рое' ||
              word === 'пое'))
        )
          continue; //Exception
        return word;
      }
    }
    for (let pattern_element of PATTERN_WORDS) {
      if (word === pattern_element) {
        return word;
      }
    }
  }
  return undefined;
}

function getIncludedPattern_trie(messageArray: string[]) {
  console.time('Trie');
  for (let word of messageArray) {
    if (trie.lookup(word)) {
      console.timeEnd('Trie');
      return word;
    }
  }
  console.timeEnd('Trie');
  return undefined;
}

function getMessageText(message: Message) {
  return (message.text || message.caption)?.toLowerCase() || undefined;
}

function isContainUkLetters(messageText: string) {
  return UK_LETTERS.some((letter) => messageText.indexOf(letter) !== -1);
}

function getDeleteReason(restricted_pattern: string) {
  return `\n\nПричина видалення: «${restricted_pattern}».`;
}

function log(ctx: Context, messageText: string, pattern_element: string) {
  if (ctx.chat?.type === 'private') return;

  const log_message = `
  Deleted Message:

  Chat:
    Title: ${ctx.chat?.title}
    @${ctx.chat?.type !== 'group' ? ctx.chat?.username || '-' : '-'}
    ID: ${ctx.chat?.id}

  From:
    Name: [${ctx.from?.first_name}${ctx.from?.last_name || ''}](tg://user?id=${
    ctx.from?.id
  })
    Tag: @${ctx.from?.username || '-'}
    ID: ${ctx.from?.id}

  Message:
    ${messageText}
  Reason: ${pattern_element}`;

  console.log(log_message);
  bot.api.sendMessage(bot.daddy, prepareStringForMarkdown(log_message), {
    parse_mode: 'Markdown',
  });
}

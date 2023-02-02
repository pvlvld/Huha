import { Message } from '@grammyjs/types';
import { Context } from 'grammy';
import { sendMessage } from '../helpers//sendMessage';
import { deleteMessage } from '../commands/deleteMessage';
import { errorHandler } from './errorHandler';
import { bot } from '../bot';
import { prepareStringForMarkdown } from '../helpers/prepareStringForMarkdown';
import { getWords } from '../trie/getWords';
import Cache from '../utils/cache';
const Trie = require('../trie/trie-module');

if (!process.env.RU_WORDS || !process.env.RU_LETTERS || !process.env.RU_ENDS)
  throw new Error('ruspig PATTERN must be defined');

const trie = new Trie(getWords());

const RU_WORDS = process.env.RU_WORDS?.split('|');
const RU_LETTERS = process.env.RU_LETTERS?.split('|');
const RU_ENDS = process.env.RU_ENDS?.split('|');

const DEFAULT_REPLY = 'Тут спілкуються українською.';

const TRIE_WORDS: Set<string> = new Set();

// Helpers
function breakLineToSpaces(str: string) {
  return str.replace(/(\r\n|\r|\n)/g, ' ');
}

function getMessageText(message: Message) {
  return (message.text || message.caption)?.toLowerCase() || undefined;
}

function getDeleteReason(restricted_pattern: string) {
  return `\n\nПричина видалення: «${restricted_pattern}».`;
}

function removeQuoted(text: string) {
  return text.replaceAll(/["«]((?:""|[^"])*)["»]/g, '');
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

// Logic
export async function textHandler(ctx: Context) {
  if (!ctx.msg || !ctx.chat) return;
  let messageText = getMessageText(ctx.msg);
  if (!messageText || messageText.length < 2) return;

  if (ctx.chat.id === -1001603051049) return; // Exception

  messageText = removeQuoted(messageText);

  const messageUniqueWords = [
    ...new Set(breakLineToSpaces(messageText).split(/,+|\s+/)),
  ];
  let included_pattern = getIncludedPattern_arr(messageUniqueWords);

  const trie_check = getIncludedPattern_trie(messageUniqueWords);
  trieAnalysis(trie_check, included_pattern);

  if (
    !included_pattern &&
    Cache.get(`${ctx.chat.id}_fullvocabulary_on`) === true
  ) {
    included_pattern = trie_check;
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
  if (ctx.chat.id === -1001669725265) {
    reply += getDeleteReason('Тому що іди нахуй, от чому!'); // exclusive feature
  } else {
    reply += getDeleteReason(included_pattern);
  }

  await sendMessage(ctx.msg, ctx.chat, reply).catch((err) =>
    errorHandler(err, ctx.chat, textHandler.name)
  );
  deleteMessage(ctx).catch((err) =>
    errorHandler(err, ctx.chat, textHandler.name)
  );
  log(ctx, messageText, included_pattern);
}

function getIncludedPattern_arr(messageWords: string[]): string | undefined {
  // console.time('Default check');
  for (let i = 0; i < messageWords.length; i++) {
    for (let ru_letter of RU_LETTERS) {
      if (messageWords[i].indexOf(ru_letter) !== -1) {
        // console.timeEnd('Default check');

        return messageWords[i];
      }
    }

    for (let ru_end of RU_ENDS) {
      if (messageWords[i].length > 2 && messageWords[i].endsWith(ru_end)) {
        if (
          (ru_end === 'ии' && messageWords[i].indexOf('иии') !== -1) ||
          (ru_end === 'ее' && messageWords[i].indexOf('еее') !== -1) ||
          (ru_end === 'ают' && messageWords[i].indexOf('кают') !== -1) ||
          (ru_end === 'мя' && messageWords[i].indexOf('імя') !== -1) ||
          (ru_end === 'олько' && messageWords[i] === 'кустаная') ||
          (ru_end === 'ная' && messageWords[i] === 'колько') ||
          (ru_end === 'ной' &&
            (messageWords[i] === 'параной' || messageWords[i] === 'ханой')) ||
          (ru_end === 'его' &&
            (messageWords[i] === 'его' ||
              messageWords[i] === 'освего' ||
              messageWords[i] === 'лего')) ||
          (ru_end === 'ое' &&
            (messageWords[i] === 'алое' ||
              messageWords[i] === 'каланхое' ||
              messageWords[i] === 'каное' ||
              messageWords[i] === 'рое' ||
              messageWords[i] === 'пое'))
        )
          continue; //Exceptions
        // console.timeEnd('Default check');

        return messageWords[i];
      }
    }
    for (let ru_word of RU_WORDS) {
      if (messageWords[i] === ru_word) {
        if (
          messageWords[i].length === 1 &&
          ((!!messageWords[i - 1] && messageWords[i - 1].length === 1) ||
            (!!messageWords[i + 1] && messageWords[i + 1].length === 1) ||
            !isNaN(parseInt(messageWords[i - 1])))
        )
          continue; //Exception for the case when every letter in the word is written through a space
        // console.timeEnd('Default check');

        return messageWords[i];
      }
    }
  }
  // console.timeEnd('Default check');
  return undefined;
}

function getIncludedPattern_trie(messageWords: string[]) {
  // console.time('Trie check');
  for (let word of messageWords) {
    if (trie.lookup(word)) {
      // console.timeEnd('Trie check');
      return word;
    }
  }
  // console.timeEnd('Trie check');
  return undefined;
}

function trieAnalysis(
  trie_word: string | undefined,
  pattern_word: string | undefined
) {
  if (!trie_word || pattern_word) return;
  TRIE_WORDS.add(trie_word);
  if (TRIE_WORDS.size < 10) return;

  bot.api.sendMessage(bot.daddy, `TRIE WORDS:\n${[...TRIE_WORDS]}`, {
    parse_mode: 'Markdown',
  });
  TRIE_WORDS.clear();
}

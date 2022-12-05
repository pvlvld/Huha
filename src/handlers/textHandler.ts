import { Message } from '@grammyjs/types';
import { IS_DEBUG } from './../consts/const';
import { Context } from 'grammy';
import { sendMessage } from '../helpers//sendMessage';
import { deleteMessage } from '../commands/deleteMessage';
import { errorHandler } from './errorHandler';
import { bot } from '../bot';
import { prepareStringForMarkdown } from '../helpers/prepareStringForMarkdown';

if (process.env.PATTERN === undefined)
  throw new Error('ruspig PATTERN must be defined');

const PATTERN = process.env.PATTERN?.split('|');
if (IS_DEBUG()) {
  console.log(PATTERN);
}

const UK_LETTERS = ['і', 'ї', 'є'];

const DEFAULT_REPLY = 'Тут спілкуються українською.';

function breakLineToSpaces(str: string) {
  return str.replace(/(\r\n|\r|\n)/g, ' ');
}

export async function textHandler(ctx: Context) {
  if (!ctx.msg || !ctx.chat) return;
  const messageText = getMessageText(ctx.msg);
  if (!messageText) return;
  const messageTextArray = breakLineToSpaces(messageText).split(/,| /);

  const included_pattern = getIncludedPattern(messageText, PATTERN);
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

function getIncludedPattern(
  messageText: string,
  pattern: string[]
): string | undefined {
  for (let pattern_element of pattern) {
    if (messageText.indexOf(pattern_element) === -1) continue;
    if (
      (pattern_element === 'ии ' && messageText.indexOf('иии') !== -1) ||
      (pattern_element === 'ее ' && messageText.indexOf('еее') !== -1)
    )
      continue; //Exception
    return pattern_element;
  }
  return undefined;
}

function getMessageText(message: Message) {
  return (message.text || message.caption)?.toLowerCase() || undefined;
}

function isContainUkLetters(messageText: string) {
  return UK_LETTERS.some((letter) => messageText.indexOf(letter) !== -1);
}

function getDeleteReason(restricted_pattern: string) {
  if (!Object.hasOwn(PATTERNS_TO_EXTEND_REASON, restricted_pattern)) return '';
  return `\n\nВ українській мові немає ${PATTERNS_TO_EXTEND_REASON[restricted_pattern]} «${restricted_pattern}»`;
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

const PATTERNS_TO_EXTEND_REASON: any = {
  ' и ': 'сполучника',
  э: 'літери',
  ' с ': 'прийменника',
  тся: 'закінчення',
  ' к ': 'прийменника',
  ы: 'літери',
  ё: 'літери',
};

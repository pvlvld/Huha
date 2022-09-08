import { IS_DEBUG } from './../consts/const';
import { Context } from 'grammy';
import { sendMessage } from '../helpers//sendMessage';
import { deleteMessage } from '../commands/deleteMessage';
import { errorHandler } from './errorHandler';

if (process.env.PATTERN === undefined)
  throw new Error('ruspig PATTERN must be defined');

const PATTERN = process.env.PATTERN?.split('|');
if (IS_DEBUG()) {
  console.log(PATTERN);
}

const UK_LETTERS = ['і', 'ї', 'є'];

const DEFAULT_REPLY = 'Тут спілкуються українською.';

export async function textHandler(ctx: Context) {
  const messageText = getUpdateText(ctx);
  if (!messageText) return;

  const included_pattern = getIncludedPattern(messageText, PATTERN);
  if (!included_pattern) return;

  let reply = DEFAULT_REPLY;
  if (isContainUkLetters(messageText))
    reply += getDeleteReason(included_pattern);

  await sendMessage(ctx, reply).catch((err) => errorHandler(err, ctx.chat));
  deleteMessage(ctx).catch((err) => errorHandler(err, ctx.chat));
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

function getUpdateText(ctx: Context) {
  return (ctx.msg?.text || ctx.msg?.caption)?.toLowerCase() || undefined;
}

function isContainUkLetters(messageText: string) {
  return UK_LETTERS.some((letter) => messageText.indexOf(letter) !== -1);
}

function getDeleteReason(restricted_pattern: string) {
  if (PATTERNS_TO_EXTEND_REASON.indexOf(restricted_pattern) == -1) return '';
  return `\n\nВ українській мові немає "${restricted_pattern}"`;
}

function log(ctx: Context, messageText: string, pattern_element: string) {
  console.log(
    `Chat: ${ctx.chat?.id} | Author: ${JSON.stringify(
      ctx.from
    )}\nText:\n${messageText}\nRemoved for this: ${pattern_element}`
  );
}

const PATTERNS_TO_EXTEND_REASON = [
  ' и ',
  'э',
  ' c ',
  'тся',
  ' к ',
  'ы',
  'ё',
  ' к ',
];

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

const DEFAULT_REPLY = 'Тут спілкуються українською.';

export async function textHandler(ctx: Context) {
  if (!ctx.msg) return;
  const messageText =
    (ctx.msg.text || ctx.msg.caption)?.toLowerCase() || undefined;

  if (!messageText) return;
  let reply = DEFAULT_REPLY;
  for (let i = 0; i < PATTERN.length; i++) {
    if (messageText.indexOf(PATTERN[i]) !== -1) {
      if (
        PATTERN[i] === ('ее ' || 'ии ') &&
        messageText.indexOf('еее' || 'иии') !== -1
      )
        break; //Exception
      // if (PATTERN[i] === 'ии ' && messageText.indexOf('иии') !== 1) break; //Exception

      const IS_CONTAIN_UK_LETTERS = messageText.includes('і' || 'ї');
      if (IS_CONTAIN_UK_LETTERS) reply += getDeleteReason(PATTERN[i]);
      await sendMessage(ctx, reply);
      deleteMessage(ctx).catch((err) => errorHandler(err, ctx));

      console.log(
        `Chat: ${ctx.chat?.id} | Author: ${JSON.stringify(
          ctx.from
        )}\nText:\n${messageText}\nRemoved for this: ${PATTERN[i]}`
      );
      break;
    }
  }
}

function getDeleteReason(
  restricted_pattern: string,
  reply: string = DEFAULT_REPLY
) {
  if (PATTERNS_TO_EXTEND_REASON.includes(restricted_pattern)) return '';
  return `\n\nВ українській мові немає "${restricted_pattern}"`;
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

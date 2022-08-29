import { IS_DEBUG } from './../consts/const';
import { Context } from 'grammy';
import { sendMessage } from '../helpers//sendMessage';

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
      if (PATTERN[i] === 'ее ' && messageText.indexOf('еее') !== 1) break; //Exception
      if (PATTERN[i] === 'ии ' && messageText.indexOf('иии') !== 1) break; //Exception

      const IS_CONTAIN_UK_LETTERS = messageText.includes('і' || 'ї');
      if (IS_CONTAIN_UK_LETTERS) reply += getDeleteReason(PATTERN[i]);
      await sendMessage(ctx, reply);
      ctx.deleteMessage();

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
  const messageCorrection = REASON_MAP[restricted_pattern];

  if (!messageCorrection) return '';
  return `\n\nВ українській мові немає "${restricted_pattern.trim()}" -> "${messageCorrection}"`;
}

const REASON_MAP: { [key: string]: string } = {
  ' и ': 'і',
  э: 'є',
  ' с ': 'з',
  тся: 'ться',
  ' к ': 'до',
};

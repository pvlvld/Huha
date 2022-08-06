import { Context } from 'grammy';
import { sendMessage } from '../helpers//sendMessage';
import * as dotenv from 'dotenv';
dotenv.config({ path: `./.env` });

if (process.env.PATTERN === undefined)
  throw new Error('ruspig pattern must be defined');

const pattern = process.env.PATTERN?.split(',');

export function textHandler(ctx: Context) {
  if (ctx.msg === undefined) return;
  const messageText = (ctx.msg.text || ctx.msg.caption)?.toLowerCase();
  if (!messageText) return;

  for (let i = 0; i < pattern.length; i++) {
    if (messageText.indexOf(pattern[i]) !== -1) {
      if (pattern[i] === 'ее ' && messageText.indexOf('еее') !== 1) break; //Exception
      if (pattern[i] === 'ии ' && messageText.indexOf('иии') !== 1) break; //Exception
      sendMessage(ctx, 'Тут спілкуються українською.').then(() => {
        ctx.deleteMessage().catch((error) => {
          console.error(error);
        });
      });

      console.log(
        `Chat: ${ctx.chat?.id} | Author: ${JSON.stringify(
          ctx.from
        )}\nText: \n${messageText}\nRemoved for this: ${pattern[i]}`
      );
      break;
    }
  }
}

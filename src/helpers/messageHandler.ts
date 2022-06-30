import { sendMessage } from './sendMessage';
import { deleteMessage } from './deleteMessage';
import { isAdmin } from './isAdmin';
import { isForward } from './isForward';
import * as dotenv from 'dotenv';
dotenv.config({ path: `./.env` });

const pattern = process.env.PATTERN?.split(',') || 'undefined';

if (pattern === 'undefined') throw new Error('ruspig pattern undefined');

export async function messageHandler(ctx: any) {
  if (ctx.update.message.chat.type === 'private') {
    ctx.reply('Бот працює лише в чаті.');
  } else {
    console.log(isForward(ctx) || !(await isAdmin(ctx)));
    if (!isForward(ctx)) {
      if (!(await isAdmin(ctx))) {
        if (ctx.update.message.text !== undefined) {
          // textHandler();
          ctx.update.message.text = ctx.update.message.text.toLowerCase();

          for (let i = 0; i < pattern.length; i++) {
            if (ctx.update.message.text.indexOf(pattern[i]) !== -1) {
              if (
                pattern[i] === 'ее ' &&
                ctx.update.message.text.indexOf('еее')! == 1
              ) {
                break;
              }
              try {
                await sendMessage(ctx, 'Тут спілкуються українською.');
                deleteMessage(ctx.chat.id, ctx.update.message.message_id);
                console.log(
                  `Author: ${JSON.stringify(ctx.from)}\nText: \n${
                    ctx.message.text
                  }\n\nRemoved for this: ${pattern[i]}`
                );
              } catch (error) {}
              break;
            }
          }
        }
      }
      if (ctx.update.message.sticker !== undefined) {
        // stickerHandler();
        console.log(ctx.update.message.sticker.set_name); // this here to check the name in future
        if (ctx.message.sticker.set_name === 'totallynormalvideostickers') {
          deleteMessage(ctx.chat.id, ctx.update.message.message_id);
        }
        if (ctx.update.message.animation !== undefined) {
          // gifHandler();
        }
      }
    }
  }
}

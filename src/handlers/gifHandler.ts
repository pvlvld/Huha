import { Context } from 'grammy';

//TODO: move to DB
const RESTRICTED_GIF_LIST = ['AgADpQsAAjTEQVM'];

export function gifHandler(ctx: Context) {
  if (process.env.DEBUG === 'true') {
    console.debug(
      `GIF ID: ${ctx.msg?.document?.file_unique_id}\nFromID: ${ctx.from?.id} username: ${ctx.from?.username}`
    );
  }

  if (ctx.msg?.document?.file_unique_id === undefined) return;
  const gifId = ctx.msg?.document?.file_unique_id;

  if (RESTRICTED_GIF_LIST.indexOf(gifId) !== -1) {
    ctx.deleteMessage();
    console.log(`Restricted GIF\nFrom: ${JSON.stringify(ctx.from)}`);
    return;
  }
}

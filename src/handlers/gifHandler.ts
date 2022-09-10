import { Context } from 'grammy';
import { errorHandler } from './errorHandler';

//TODO: move to DB
// ruzzian GIFs
const RESTRICTED_GIF_LIST = [
  'AgADqAcAAmExGEs',
  'AgADXwYAAr3sIEo',
  'AgADsBAAAvjNuUg',
  'AgADLh4AAkg6sEk',
  'AgADHQkAAna1uFI',
  'AgADCCQAApoBmEo',
  'AgADFx4AAkwQEEk',
  'AgADRQkAAhKfMUo',
  'AgADWxgAAr1aUEs',
  'AgADbAMAArg_tVI',
  'AgADIgMAAsCtvVI',
  'AgADQhcAAmCzAUs',
  'AgADaxkAAgc9EEs',
  'AgADhBYAAuXQ8Ug',
  'AgADRwcAAonzKUo',
  'AgAD6gkAAp5wCEs',
  'AgADXRcAAq45oEo',
  'AgAD2wEAArGryws',
  'AgADNwkAAm40kEs',
  'AgADowoAAtqT4Us',
  'AgAD3gIAAoIWLVM',
  'AgADfBEAApPKMUg',
  'AgADLhkAAsWg4Es',
  'AgADGQwAAl9-GVE',
  'AgADlwEAAhC8yEQ',
  'AgADXwIAAl6sUEo',
  'AgADtAIAAuyfZVE',
  'AgADugQAAu7L6Ek',
  'AgADohcAAsMhoEo',
  'AgADCRQAAirbgUo',
  'AgADmxsAAiF4wEg',
  'AgADhxcAAi8oIUg',
  'AgADgxcAAi8oIUg',
  'AgAD8wcAAoflGEk',
  'AgADThsAAptJ6Eo',
  'AgADtBsAAhud6Uk',
  'AgADFgwAAsZHyUg',
];

export function gifHandler(ctx: Context) {
  if (process.env.DEBUG === 'true') {
    console.debug(
      `GIF ID: ${ctx.msg?.document?.file_unique_id}\nFromID: ${ctx.from?.id} username: ${ctx.from?.username}`
    );
  }

  if (ctx.msg?.document?.file_unique_id === undefined) return;
  const gifId = ctx.msg?.document?.file_unique_id;

  if (RESTRICTED_GIF_LIST.indexOf(gifId) !== -1) {
    ctx
      .deleteMessage()
      .catch((err) => errorHandler(err, ctx.chat, gifHandler.name));
    console.log(`Restricted GIF\nFrom: ${JSON.stringify(ctx.from)}`);
    return;
  }
}

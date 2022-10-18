import { Chat, Message, User } from '@grammyjs/types';
import { bot } from '../bot';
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

export function gifHandler(message: Message, chat: Chat, from: User) {
  if (process.env.DEBUG === 'true') {
    console.debug(
      `GIF ID: ${message.document?.file_unique_id}\nFromID: ${from?.id} username: ${from?.username}`
    );
  }

  if (message.document?.file_unique_id === undefined) return;
  const gifId = message.document?.file_unique_id;

  if (RESTRICTED_GIF_LIST.indexOf(gifId) !== -1) {
    bot.api
      .deleteMessage(chat.id, message.message_id)
      .catch((err: any) => errorHandler(err, chat, gifHandler.name));
    console.log(`Restricted GIF\nFrom: ${JSON.stringify(from)}`);
    return;
  }
}

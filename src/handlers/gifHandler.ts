import { Chat, Message, User } from '@grammyjs/types';
import { bot } from '../bot';
import { errorHandler } from './errorHandler';
import Cache from '../utils/cache';
import { IS_DEBUG } from '../consts/const';

//TODO: move to DB
// ruzzian GIFs
const RESTRICTED_GIF_LIST = [
  'AgADqAcAAmExGEs',
  'AgADExoAArsX8Eg',
  'AgADoRcAAjKYwUg',
  'AgADhBcAAsuZEEk',
  'AgADuwoAAvKkSEs',
  'AgADEgMAArvIDVM',
  'AgADGQsAApgEMUo',
  'AgADJCAAAj85kUo',
  'AgADyRoAAj85mUo',
  'AgAD-xgAAtncWEs',
  'AgAD7BIAAlD2-Ug',
  'AgADBwMAAnvOtFI',
  'AgADOQMAAsbTBVM',
  'AgAD5AoAAyEYSg',
  'AgADgQ4AArK6YEk',
  'AgADJQMAApPZtVI',
  'AgADAQMAAuAVDVM',
  'AgADWwMAAkuBBVM',
  'AgADLQMAApLnBFM',
  'AgADDBcAAppJ4Eo',
  'AgADoBkAAjxrYUs',
  'AgADuxsAAvqfcUs',
  'AgADcxoAAjxrYUs',
  'AgADxRsAAvqfcUs',
  'AgADOxgAAvqfeUs',
  'AgADtQgAAl7MiVI',
  'AgADRxkAAuvB-Uk',
  'AgADoRsAAgxPuEs',
  'AgADZBQAAnh7mUs',
  'AgAD0BsAAhzbgUo',
  'AgADmhoAAngyyEs',
  'AgADrBcAArk68Uo',
  'AgADnhEAAp5aiUs',
  'AgADjAUAAlNt4Es',
  'AgADIBQAAggQ0Uk',
  'AgADGAMAAnxuJFM',
  'AgADCgMAAj7jBVM',
  'AgADyxwAAsw4CUg',
  'AgADQxgAAirLsEo',
  'AgADnSEAAoa-kUo',
  'AgADqhoAApQGyUo',
  'AgADMQMAAjE9BVM',
  'AgADExAAAnFvsEo',
  'AgADUBcAAhzhGEo',
  'AgADXxYAAoh4aEo',
  'AgADYAkAAqIP6FM',
  'AgADnyMAAgQyaEs',
  'AgADSAMAAtcMFVA',
  'AgAD8RUAAvd-iUs',
  'AgADVSYAApxXKEs',
  'AgADiBgAAp-5cUs',
  'AgADRiYAApxXKEs',
  'AgADnCEAArqIuUo',
  'AgADUyYAApxXKEs',
  'AgADRwMAAnL7JVM',
  'AgADUiYAApxXKEs',
  'AgAD9Q0AAjHSiUk',
  'AgADViYAApxXKEs',
  'AgADRiQAAk1gIEs',
  'AgADtCAAAhfqOEs',
  'AgADQSYAApxXKEs',
  'AgADARsAAojDUEs',
  'AgAD1iEAAvijiEk',
  'AgADvCAAAhfqOEs',
  'AgAD9gsAAjFicUg',
  'AgADsiAAAhfqOEs',
  'AgADWiYAApxXKEs',
  'AgADulQAAkjhoEs',
  'AgAD0lQAAkjhoEs',
  'AgADsxUAAkP3UUk',
  'AgADwhgAAsh_KEo',
  'AgADiSAAApIAASFL',
  'AgADqx4AAh2NyUo',
  'AgADVB8AAmkcqEk',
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
  'AgAD8BoAAsoAAflK',
  'AgADARwAAosPQEs',
  'AgADUh4AAsLXsUs',
  'AgADJCAAAomUKEo',
  'AgADhhwAAqgfAUo',
  'AgAD3BoAAllVMEs',
  'AgADCSYAAsvMmEk',
  'AgADjicAAiZkkUk',
  'AgAD3x0AAkbyAAFI',
  'AgADgCAAAouzAUs',
  'AgAD5xsAAhAUAUs',
  'AgADqiAAAhGkQUo',
  'AgADxxcAAuj8yUk',
  'AgADqAoAAslmIEk',
  'AgAD7AIAAln0nFA',
  'AgADjh4AAg9-oUk',
  'AgADkCAAAqEE8Ek',
  'AgADTBcAAmCzAUs',
  'AgADeRYAAmEgyUg',
  'AgADSxQAAnvquEs',
  'AgADIwMAAuQhBVM',
  'AgADVg4AAiyPCEo',
  'AgADEAMAAtV4BVM',
  'AgADZA4AArJB-Ek',
  'AgADgQMAAlcQ1FE',
  'AgADhyIAAivw-Ek',
];

export function gifHandler(message: Message, chat: Chat, from: User) {
  if (IS_DEBUG()) {
    console.debug(
      `\nGIF ID: ${message.document?.file_unique_id}\nFromID: ${
        from?.id
      } username: ${from?.username}\nRestricted: ${isRestricted(
        //@ts-ignore
        message.document?.file_unique_id
      )}`
    );
  }

  if (message.document?.file_unique_id === undefined) return false;
  const gifId = message.document?.file_unique_id;

  if (isRestricted(gifId)) {
    bot.api
      .deleteMessage(chat.id, message.message_id)
      .catch((err: any) => errorHandler(err, chat, gifHandler.name));

    console.log(`Restricted GIF\nFrom: ${JSON.stringify(from)}`);

    const chat_raid_mode_on = Cache.get(`${chat.id}_raid_mode`) || false;
    if (chat_raid_mode_on) {
      bot.api.banChatMember(chat.id, from.id).catch(() => {});
      bot.api.deleteMessage(chat.id, message.message_id).catch(() => {});
      return true;
    }
  }
  return false;
}

function isRestricted(file_unique_id: string) {
  return RESTRICTED_GIF_LIST.indexOf(file_unique_id) !== -1;
}

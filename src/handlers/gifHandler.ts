import { Chat, Message, User } from '@grammyjs/types';
import { bot } from '../bot';
import { errorHandler } from './errorHandler';
import Cache from '../utils/cache';
import { IS_DEBUG } from '../consts/const';
import { getChatSettingsParam } from '../helpers/chatSettings';

//TODO: move to DB
// ruzzian GIFs
const RU_GIFS = [
  'AgAD2xMAAqHpCUo',
  'AgAD8BsAAs0XKEk',
  'AgAD-wIAAj1FBFM',
  'AgAD0RwAAt4TiUo',
  'AgADVxoAAp9GAAFL',
  'AgADxxYAAhNFAUo',
  'AgADlhAAAofHMUg',
  'AgADLhUAAkbMkUk',
  'AgADaBkAAhQ-GUs',
  'AgADXSEAAkJ4EEg',
  'AgADuAwAAtJzqUs',
  'AgAD5iAAAocjSEs',
  'AgADyhIAAo9OQEk',
  'AgAEGgACF9tASw',
  'AgAD_h4AAl_tEEo',
  'AgADAx8AAl_tEEo',
  'AgADAR8AAl_tEEo',
  'AgADEAMAAp2rvFI',
  'AgADCQMAArCvBVM',
  'AgADxBkAAoN2mEs',
  'AgAD0ggAAkYaOUo',
  'AgAD4woAAgwVIVI',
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
  'AgAD6QIAAuXVDVM',
  'AgADah4AArPt4Ek',
  'AgADGCgAAh3pwEg',
  'AgADeyEAAidxeUs',
  'AgADoRsAAp_ZsEo',
  'AgADMR4AAq2QyEk',
  'AgAD1hoAAteqGEo',
  'AgADDB0AAs_zEUo',
  'AgADoigAAjxkWEg',
  'AgADFQMAAn3hBFM',
  'AgAD6BkAAh-QGEk',
  'AgADYR8AAtOpqUg',
  'AgADChYAA-YJSA',
  'AgADRScAApxXKEs',
  'AgADeCQAAsC8IEo',
  'AgADbCMAAuXq-Uk',
  'AgADMgQAAm5MOEs',
  'AgADhyMAAgnEYUo',
  'AgADiwoAAqzVoFI',
  'AgAD4yEAAntryEk',
  'AgAD1R4AAu9nkUk',
  'AgAD2B4AAu9nkUk',
  'AgADzB4AAu9nkUk',
  'AgADPgoAAuKXCVM',
  'AgADNA4AAnkgoUk',
  'AgADeAcAAmF4sEs',
];

// const PORN_GIFS = []

export async function gifHandler(message: Message, chat: Chat, from: User) {
  const file_unique_id = message.document?.file_unique_id;
  if (!file_unique_id) return false;

  if (IS_DEBUG()) {
    console.debug(
      `\nGIF ID: ${file_unique_id}\nFromID: ${from?.id} username: ${
        from?.username
      }\nRestricted: ${isRestricted(file_unique_id)}`
    );
  }

  if (isRestricted(file_unique_id)) {
    bot.api
      .deleteMessage(chat.id, message.message_id)
      .catch((err: any) => errorHandler(err, chat, gifHandler.name));

    console.log(`Restricted GIF\nFrom: ${JSON.stringify(from)}`);

    if (await getChatSettingsParam(chat.id, 'raid_mode')) {
      bot.api.banChatMember(chat.id, from.id).catch(() => {});
      bot.api.deleteMessage(chat.id, message.message_id).catch(() => {});
      return true;
    }
  }
  return false;
}

function isRestricted(file_unique_id: string) {
  return RU_GIFS.indexOf(file_unique_id) !== -1;
}

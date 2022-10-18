import { Message, Chat, User } from '@grammyjs/types';
import { bot } from '../bot';
import { errorHandler } from './errorHandler';

//only in lowercase
//TODO: move to DB
const RESTRICTED_STICKER_SETS = [
  'totallynormalvideostickers',
  'privetrus',
  'hoholsoset_by_fstikbot',
  'xohlisosyt_by_fstikbot',
  'hohlypidorasy',
  'salodlzslava',
  'hoholssss_by_fstikbot',
  'gruz200ukr',
  'kaakookool',
  'heroyamsalo',
  'arestovichnapizdel_by_fstikbot',
  'ksksosowsodi_by_fstikbot',
  'f_vvyh7uh_5162568351_by_fstikbot',
  'kotiki17_by_fstikbot',
  'zapobedoy',
  'hoholcuka_by_fstikbot',
  'za_nashih',
  'russkievperedusrainasosat_by_fstikbot',
  'cpa4iha_by_fstikbot',
  'killchochol',
  'bigmangust',
  'nefritsterzh',
  'antihoholaction_by_fstikbot',
  'tmearestovichnapizdel_by_fstikbot',
  'trupi_vsu_by_fstikbot',
  'ewrgergqerg',
  'hohlina_pidoraz_by_fstikbot',
  'hohli_pidorasi_by_fstikbot',
  'hohli_pidorasi_v2_by_fstikbot',
  'hohol_cocet_xyu199',
  'igorbezruchko',
  'hohly_sosut_hui',
  'hohlopictures',
  'hohli_pidorassi_v3_by_fstikbot',
  'russianreznya',
  'smerthahfaha_by_fstikbot',
  'romanhorse',
  'oborotka420',
  'faina_hohljandija_by_fstikbot',
  'hohlyandiya_by_fstikbot',
  'infernolantihohol2_by_fstikbot',
  'deadykrop',
  'vecnayavesna',
  'thezfilesone',
  'banderafarsh',
  'ne90e_memes_mykola_2',
  'ussrsticker',
  'smert_hohlam',
  'f_z94qjz4uo_725418493_by_fstikbot',
  'stepanbanderaoun_by_fstikbot',
  'g30liejld_1001423957942_by_quotlybot',
];

export function stickerHandler(message: Message, chat: Chat, from: User) {
  if (process.env.DEBUG === 'true') {
    console.debug(
      `STICKER SET: ${message.sticker?.set_name?.toLowerCase()}\nFromID: ${
        from.id
      } username: ${from.username}`
    );
  }

  if (message.sticker?.set_name === undefined) return;
  const stickerSetName = message.sticker.set_name.toLowerCase();

  if (RESTRICTED_STICKER_SETS.indexOf(stickerSetName) !== -1) {
    bot.api
      .deleteMessage(chat.id, message.message_id)
      .catch((err: any) => errorHandler(err, chat, stickerHandler.name));
    console.log(`Stick: ${stickerSetName}\nFrom: ${JSON.stringify(from)}`);
    return;
  }
}

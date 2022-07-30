import { Context } from 'grammy';
import { sendMessage } from './sendMessage';
import { isAdmin } from './isAdmin';
import { isForward } from './isForward';
import { isAllowedChat } from './isAllowedChat';
import * as dotenv from 'dotenv';
dotenv.config({ path: `./.env` });

const pattern = process.env.PATTERN?.split(',') || 'undefined';

if (pattern === 'undefined') throw new Error('ruspig pattern undefined');
//both move to the db ↑↓
//only in lowercase
const BANNED_PACK = [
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
];

const BANNED_GROUP = ['труха'];

const BANNED_FILE_EXT = ['.exe', '.apk'];

const isIllegalFileExt = new RegExp('.(apk|exe)$', 'i');

export async function messageHandler(ctx: Context) {
  if (ctx.chat?.type === 'private') {
    ctx.reply('Бот працює лише в чаті.');
    return;
  }
  if (!(await isAllowedChat(ctx))) return;
  if (await isAdmin(ctx)) return;
  if (!isForward(ctx)) {
    if (!!ctx.msg?.text || !!ctx.msg?.caption) {
      // textHandler();
      const text = (ctx.msg.text || ctx.msg.caption)?.toLowerCase();
      if (!text) return;
      for (let i = 0; i < pattern.length; i++) {
        if (text.indexOf(pattern[i]) !== -1) {
          if (pattern[i] === 'ее ' && text.indexOf('еее') !== 1) break; //Exception
          if (pattern[i] === 'ии ' && text.indexOf('иии') !== 1) break; //Exception
          sendMessage(ctx, 'Тут спілкуються українською.').then(() => {
            ctx.deleteMessage().catch((error) => {
              console.error(error);
            });
          });
          console.log(
            `Chat: ${ctx.chat?.id} | Author: ${JSON.stringify(
              ctx.from
            )}\nText: \n${text}\nRemoved for this: ${pattern[i]}`
          );
          break;
        }
      }
    }
  }

  if (!!ctx.msg?.sticker?.set_name) {
    // stickerHandler();
    ctx.msg.sticker.set_name = ctx.msg.sticker.set_name.toLowerCase();
    if (BANNED_PACK.indexOf(ctx.msg.sticker.set_name) !== -1) {
      ctx.deleteMessage();
      console.log(
        `Stick: ${ctx.msg.sticker.set_name}\nFrom: ${JSON.stringify(ctx.from)}`
      );
      return;
    }
  }

  if (!!ctx.msg?.animation) {
    // gifHandler();
    return;
  }

  if (!!ctx.msg?.document?.file_name) {
    const currentFileName = ctx.msg.document.file_name.toLowerCase();
    for (let i = 0; i < BANNED_FILE_EXT.length; i++) {
      if (currentFileName?.endsWith(BANNED_FILE_EXT[i])) {
        ctx.deleteMessage();
        break;
      }
    }
  }

  if (
    ctx.msg?.forward_from_chat?.type !== 'private' &&
    !!ctx.msg?.forward_from_chat?.title
  ) {
    const title = ctx.msg?.forward_from_chat.title.toLowerCase();
    for (let i = 0; i < BANNED_GROUP.length; i++) {
      if (title.indexOf(BANNED_GROUP[i]) !== -1) {
        ctx.deleteMessage();
        break;
      }
    }
    return;
  }
}

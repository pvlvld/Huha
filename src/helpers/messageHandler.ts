import { sendMessage } from './sendMessage';
import { deleteMessage } from './deleteMessage';
import { isAdmin } from './isAdmin';
import { isForward } from './isForward';
import * as dotenv from 'dotenv';
dotenv.config({ path: `./.env` });

const pattern = process.env.PATTERN?.split(',') || 'undefined';

if (pattern === 'undefined') throw new Error('ruspig pattern undefined');

export async function messageHandler(ctx: any) {
  if (ctx.chat.type === 'private') {
    ctx.reply('Бот працює лише в чаті.');
  } else {
    if (!isForward(ctx)) {
      if (!(await isAdmin(ctx))) {
        if (
          ctx.message.text !== undefined ||
          ctx.message.caption !== undefined
        ) {
          // textHandler();
          const text = (ctx.message.text || ctx.message.caption).toLowerCase();
          for (let i = 0; i < pattern.length; i++) {
            if (text.indexOf(pattern[i]) !== -1) {
              if (pattern[i] === 'ее ' && text.indexOf('еее')! == 1) {
                break;
              }
              try {
                await sendMessage(ctx, 'Тут спілкуються українською.');
                deleteMessage(ctx.chat.id, ctx.message.message_id);
                console.log(
                  `Author: ${JSON.stringify(
                    ctx.from
                  )}\nText: \n${text}\nRemoved for this: ${pattern[i]}`
                );
              } catch (error) {}
              break;
            }
          }
        }
      }
      if (ctx.message.sticker !== undefined) {
        // stickerHandler();
        console.log(ctx.message.sticker.set_name); // this here to check the name in future
        if (
          ctx.message.sticker.set_name === 'totallynormalvideostickers' ||
          'Hoholsoset_by_fStikBot' ||
          'Xohlisosyt_by_fStikBot' ||
          'HohlyPidorasy' ||
          'salodlzslava' ||
          'Hoholssss_by_fStikBot' ||
          'gruz200ukr' ||
          'Kaakookool' ||
          'HEROYAMSALO' ||
          'ArestovichNapizdel_by_fStikBot' ||
          'Ksksosowsodi_by_fStikBot' ||
          'f_vvyh7uh_5162568351_by_fStikBot' ||
          'Kotiki17_by_fStikBot' ||
          'ZaPobedoy' ||
          'Hoholcuka_by_fStikBot' ||
          'Za_nashih' ||
          'russkievperedusrainasosat_by_fStikBot' ||
          'Cpa4iHa_by_fStikBot' ||
          'killchochol' ||
          'BigMangust' ||
          'NefritSterzh' ||
          'Antihoholaction_by_fStikBot' ||
          'tmeArestovichNapizdel_by_fStikBot' ||
          'Trupi_VSU_by_fStikBot' ||
          'EWRGERGQERG' ||
          'Hohlina_pidoraZ_by_fStikBot' ||
          'Hohli_pidorasi_by_fStikBot' ||
          'Hohli_pidorasi_v2_by_fStikBot' ||
          'Hohol_cocet_xyu199' ||
          'igorbezruchko' ||
          'hohly_sosut_hui' ||
          'hohlopictures' ||
          'Hohli_pidorASSi_v3_by_fStikBot' ||
          'RussianReznya' ||
          'Smerthahfaha_by_fStikBot' ||
          'RomanHorse' ||
          'oborotka420' ||
          'faina_hohljandija_by_fStikBot' ||
          'hohlyandiya_by_fStikBot' ||
          'infernolantihohol2_by_fStikBot' ||
          'Deadykrop' ||
          'vecnayavesna' ||
          'thezfilesone' ||
          'BanderaFarsh' ||
          'ne90e_memes_Mykola_2' ||
          'USSRsticker' ||
          'PriVetRus'
        ) {
          deleteMessage(ctx.chat.id, ctx.message.message_id);
        }
        if (ctx.message.animation !== undefined) {
          // gifHandler();
        }
      }
    }
  }
}

import { Message, Chat, User } from '@grammyjs/types';
import { bot } from '../bot';
import { errorHandler } from './errorHandler';
import Cache from '../utils/cache';
import { IS_DEBUG } from '../consts/const';
import { getChatSettingsParam } from '../helpers/chatSettings';

//only in lowercase
//TODO: move to DB
const RESTRICTED_STICKER_SETS = [
  'kotec_sasmv8g_by_memocytebot', //raid
  'trojansteal_by_fstikbot', //raid
  'cruuuuushhh', //raid
  'totallynormalvideostickers', //raid
  'killstickersa2lsbcbzdglja2vycgfjawo', //raid
  'privetrus', //raid
  'xoxlbl_ttottycku', //raid
  'ohtstickers', //raid
  'zoovqq_by_fstikbot',
  'gei_ebanble_by_fstikbot',
  'wagnergroup',
  'ru_army',
  'ba_za',
  'pozdman',
  'cocatb_xoxjlbl_2',
  'otbornoemeat2_0',
  'svosvinkavodmoroke_by_fstikbot',
  'hoholsoset_by_fstikbot',
  'xohlisosyt_by_fstikbot',
  'jopa_cum1',
  'svyazik',
  'otadzbina',
  'karga4',
  'kargokult',
  'goydamedved',
  'ctassik',
  'ikakprosto_sliv_boosty_by_fstikbot',
  'hohlypidorasy',
  'eby_xoxliv',
  'hohlina_pidoraz_by_fstikbot',
  'hohli_pidorasi_by_fstikbot',
  'hohli_pidorasi_v2_by_fstikbot',
  'hohli_pidorassi_v3_by_fstikbot',
  'hohly_sosut_hui',
  'hohol_cocet_xyu199',
  'hohlineludi',
  'hohlipidorasi',
  'ukrainkitut',
  'salodlzslava',
  'hoholssss_by_fstikbot',
  'gruz200ukr',
  'thefuhrerofficialstickers',
  'sadykhzadeh_anim',
  'rossijaiukrauna',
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
  'igorbezruchko',
  'hohlopictures',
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
  'hohligownoyedichat',
  'ukrgovnopack_by_ovalotval_by_fstikbot',
  'skakuas',
  'opersvodki_stickers',
  'trothrumlyegged_by_fstikbot',
  'sp68298d28f028162eea891e3340dffa9e_by_stckrrobot',
  'sp723a520db30fea1db0ca577d5cb1dd85_by_stckrrobot',
  'kakloschweine',
  'uvukvuvguzwwpxu_by_stikerprobot',
  'lolanaasones',
  'wagnerorchestra',
  'sticked_462227229_5_by_stickedapp_bot',
  'dzbstdrw',
  'hohli200vid',
  'presidentputin',
  'hohlypriunili_by_fstikbot',
  'rus69',
  'bhnka',
  'killnetpack',
  'putin_navsegda',
  'zhirikspack',
  'pakpups6',
  'revenlize',
  'revolushn',
  'eerietenuehoned_by_fstikbot',
  'ktopozizni',
  'pouchiliaccaul_by_fstikbot',
  'krisss_007_by_fstikbot',
  'donbass_crimea_russai',
  'ukrpigs',
  'sticked_5307774398_9_by_stickedapp_bot',
  'hohlisdohli',
  'xoxol2o22',
  'marka_ua',
  'toprussianstickers',
  'pobeda_9may',
  'pobeda_pamyat',
  'stalin_zaryad',
  'bely_jshum',
  'fightpics',
  'orthodoxchurch',
  'gorituhohlov_by_fstikbot',
  'supadzupapack_by_fstikbot',
  'rodzaevski_by_fstikbot',
  'russizm',
  'banderezka_fatui_corps',
  'protivohohol_by_fstikbot',
  'independentflag',
  'kontorapidarasov',
  'ancapsticker',
  'gaychechens_by_fstikbot',
  'spc3e94462a5c165278de020b996b90596_by_stckrrobot',
  'xouqgsy_by_stickrubot',
  'yugoslavia_in_my_heart',
  'smert_hohlam_stickers',
  'warsvirlnosed_by_fstikbot',
  'spa49354add9ddbb122e0f206f1638a07d_by_stckrrobot',
  'mjedvia_by_stickrubot',
  'smo_dn_by_fstikbot',
  'general_armageddon',
  'yazaebus',
  'f_s4u9rbih_5160438537_by_fstikbot',
  'ii123523421',
  'sticked_5307774398_4_by_stickedapp_bot',
  'yablanb',
];

export async function stickerHandler(message: Message, chat: Chat, from: User) {
  if (!message.sticker?.set_name) return false;

  const set_name = message.sticker.set_name.toLowerCase();
  const restricted = isRestricted(set_name);

  if (IS_DEBUG()) {
    console.debug(
      `\nSTICKER SET: ${set_name}\nFromID: ${from.id} username: ${from.username}\nRestricted: ${restricted}`
    );
  }

  if (restricted) {
    bot.api
      .deleteMessage(chat.id, message.message_id)
      .catch((err: any) => errorHandler(err, chat, stickerHandler.name));

    if (await getChatSettingsParam(chat.id, 'raid_mode')) {
      bot.api.banChatMember(chat.id, from.id).catch(() => {});
      bot.api.deleteMessage(chat.id, message.message_id).catch(() => {});
    }
    console.log(`Stick: ${set_name}\nFrom: ${JSON.stringify(from)}`);
    return true;
  }
  return false;
}

function isRestricted(set_name: string) {
  return RESTRICTED_STICKER_SETS.indexOf(set_name) !== -1;
}

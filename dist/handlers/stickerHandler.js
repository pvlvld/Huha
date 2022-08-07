"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.stickerHandler = void 0;
//only in lowercase
//TODO: move to DB
var RESTRICTED_STICKER_SETS = [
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
function stickerHandler(ctx) {
    var _a, _b, _c, _d, _e, _f, _g;
    if (process.env.DEBUG === 'true') {
        console.debug("STICKER SET: ".concat((_c = (_b = (_a = ctx.msg) === null || _a === void 0 ? void 0 : _a.sticker) === null || _b === void 0 ? void 0 : _b.set_name) === null || _c === void 0 ? void 0 : _c.toLowerCase(), "\nFromID: ").concat((_d = ctx.from) === null || _d === void 0 ? void 0 : _d.id, " username: ").concat((_e = ctx.from) === null || _e === void 0 ? void 0 : _e.username));
    }
    if (((_g = (_f = ctx.msg) === null || _f === void 0 ? void 0 : _f.sticker) === null || _g === void 0 ? void 0 : _g.set_name) === undefined)
        return;
    var stickerSetName = ctx.msg.sticker.set_name.toLowerCase();
    if (RESTRICTED_STICKER_SETS.indexOf(stickerSetName) !== -1) {
        ctx.deleteMessage();
        console.log("Stick: ".concat(stickerSetName, "\nFrom: ").concat(JSON.stringify(ctx.from)));
        return;
    }
}
exports.stickerHandler = stickerHandler;

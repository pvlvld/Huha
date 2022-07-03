"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || function (mod) {
    if (mod && mod.__esModule) return mod;
    var result = {};
    if (mod != null) for (var k in mod) if (k !== "default" && Object.prototype.hasOwnProperty.call(mod, k)) __createBinding(result, mod, k);
    __setModuleDefault(result, mod);
    return result;
};
var _a;
Object.defineProperty(exports, "__esModule", { value: true });
exports.messageHandler = void 0;
const sendMessage_1 = require("./sendMessage");
const deleteMessage_1 = require("./deleteMessage");
const isAdmin_1 = require("./isAdmin");
const isForward_1 = require("./isForward");
const dotenv = __importStar(require("dotenv"));
dotenv.config({ path: `./.env` });
const pattern = ((_a = process.env.PATTERN) === null || _a === void 0 ? void 0 : _a.split(',')) || 'undefined';
if (pattern === 'undefined')
    throw new Error('ruspig pattern undefined');
async function messageHandler(ctx) {
    if (ctx.chat.type === 'private') {
        ctx.reply('Бот працює лише в чаті.');
    }
    else {
        if (!(0, isForward_1.isForward)(ctx)) {
            if (!(await (0, isAdmin_1.isAdmin)(ctx))) {
                if (ctx.message.text !== undefined ||
                    ctx.message.caption !== undefined) {
                    // textHandler();
                    const text = (ctx.message.text || ctx.message.caption).toLowerCase();
                    for (let i = 0; i < pattern.length; i++) {
                        if (text.indexOf(pattern[i]) !== -1) {
                            if (pattern[i] === 'ее ' && text.indexOf('еее') == 1) {
                                break;
                            }
                            try {
                                await (0, sendMessage_1.sendMessage)(ctx, 'Тут спілкуються українською.');
                                (0, deleteMessage_1.deleteMessage)(ctx.chat.id, ctx.message.message_id);
                                console.log(`Author: ${JSON.stringify(ctx.from)}\nText: \n${text}\nRemoved for this: ${pattern[i]}`);
                            }
                            catch (error) { }
                            break;
                        }
                    }
                }
            }
            if (ctx.message.sticker !== undefined) {
                // stickerHandler();
                console.log(ctx.message.sticker.set_name); // this here to check the name in future
                if (ctx.message.sticker.set_name === 'totallynormalvideostickers' ||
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
                    'PriVetRus') {
                    (0, deleteMessage_1.deleteMessage)(ctx.chat.id, ctx.message.message_id);
                }
                if (ctx.message.animation !== undefined) {
                    // gifHandler();
                }
            }
        }
    }
}
exports.messageHandler = messageHandler;

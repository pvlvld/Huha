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
var __awaiter = (this && this.__awaiter) || function (thisArg, _arguments, P, generator) {
    function adopt(value) { return value instanceof P ? value : new P(function (resolve) { resolve(value); }); }
    return new (P || (P = Promise))(function (resolve, reject) {
        function fulfilled(value) { try { step(generator.next(value)); } catch (e) { reject(e); } }
        function rejected(value) { try { step(generator["throw"](value)); } catch (e) { reject(e); } }
        function step(result) { result.done ? resolve(result.value) : adopt(result.value).then(fulfilled, rejected); }
        step((generator = generator.apply(thisArg, _arguments || [])).next());
    });
};
var __generator = (this && this.__generator) || function (thisArg, body) {
    var _ = { label: 0, sent: function() { if (t[0] & 1) throw t[1]; return t[1]; }, trys: [], ops: [] }, f, y, t, g;
    return g = { next: verb(0), "throw": verb(1), "return": verb(2) }, typeof Symbol === "function" && (g[Symbol.iterator] = function() { return this; }), g;
    function verb(n) { return function (v) { return step([n, v]); }; }
    function step(op) {
        if (f) throw new TypeError("Generator is already executing.");
        while (_) try {
            if (f = 1, y && (t = op[0] & 2 ? y["return"] : op[0] ? y["throw"] || ((t = y["return"]) && t.call(y), 0) : y.next) && !(t = t.call(y, op[1])).done) return t;
            if (y = 0, t) op = [op[0] & 2, t.value];
            switch (op[0]) {
                case 0: case 1: t = op; break;
                case 4: _.label++; return { value: op[1], done: false };
                case 5: _.label++; y = op[1]; op = [0]; continue;
                case 7: op = _.ops.pop(); _.trys.pop(); continue;
                default:
                    if (!(t = _.trys, t = t.length > 0 && t[t.length - 1]) && (op[0] === 6 || op[0] === 2)) { _ = 0; continue; }
                    if (op[0] === 3 && (!t || (op[1] > t[0] && op[1] < t[3]))) { _.label = op[1]; break; }
                    if (op[0] === 6 && _.label < t[1]) { _.label = t[1]; t = op; break; }
                    if (t && _.label < t[2]) { _.label = t[2]; _.ops.push(op); break; }
                    if (t[2]) _.ops.pop();
                    _.trys.pop(); continue;
            }
            op = body.call(thisArg, _);
        } catch (e) { op = [6, e]; y = 0; } finally { f = t = 0; }
        if (op[0] & 5) throw op[1]; return { value: op[0] ? op[1] : void 0, done: true };
    }
};
var _a;
Object.defineProperty(exports, "__esModule", { value: true });
exports.messageHandler = void 0;
var sendMessage_1 = require("./sendMessage");
var deleteMessage_1 = require("./deleteMessage");
var isAdmin_1 = require("./isAdmin");
var isForward_1 = require("./isForward");
var isAllowedChat_1 = require("./isAllowedChat");
var dotenv = __importStar(require("dotenv"));
dotenv.config({ path: "./.env" });
var pattern = ((_a = process.env.PATTERN) === null || _a === void 0 ? void 0 : _a.split(',')) || 'undefined';
if (pattern === 'undefined')
    throw new Error('ruspig pattern undefined');
var BANNED_PACK = [
    'totallynormalvideostickers',
    'Hoholsoset_by_fStikBot',
    'Xohlisosyt_by_fStikBot',
    'HohlyPidorasy',
    'salodlzslava',
    'Hoholssss_by_fStikBot',
    'gruz200ukr',
    'Kaakookool',
    'HEROYAMSALO',
    'ArestovichNapizdel_by_fStikBot',
    'Ksksosowsodi_by_fStikBot',
    'f_vvyh7uh_5162568351_by_fStikBot',
    'Kotiki17_by_fStikBot',
    'ZaPobedoy',
    'Hoholcuka_by_fStikBot',
    'Za_nashih',
    'russkievperedusrainasosat_by_fStikBot',
    'Cpa4iHa_by_fStikBot',
    'killchochol',
    'BigMangust',
    'NefritSterzh',
    'Antihoholaction_by_fStikBot',
    'tmeArestovichNapizdel_by_fStikBot',
    'Trupi_VSU_by_fStikBot',
    'EWRGERGQERG',
    'Hohlina_pidoraZ_by_fStikBot',
    'Hohli_pidorasi_by_fStikBot',
    'Hohli_pidorasi_v2_by_fStikBot',
    'Hohol_cocet_xyu199',
    'igorbezruchko',
    'hohly_sosut_hui',
    'hohlopictures',
    'Hohli_pidorASSi_v3_by_fStikBot',
    'RussianReznya',
    'Smerthahfaha_by_fStikBot',
    'RomanHorse',
    'oborotka420',
    'faina_hohljandija_by_fStikBot',
    'hohlyandiya_by_fStikBot',
    'infernolantihohol2_by_fStikBot',
    'Deadykrop',
    'vecnayavesna',
    'thezfilesone',
    'BanderaFarsh',
    'ne90e_memes_Mykola_2',
    'USSRsticker',
    'PriVetRus',
    'smert_hohlam',
    'f_z94qjz4uo_725418493_by_fStikBot',
];
function messageHandler(ctx) {
    return __awaiter(this, void 0, void 0, function () {
        var _a, text, i, error_1;
        return __generator(this, function (_b) {
            switch (_b.label) {
                case 0:
                    if (!(ctx.chat.type === 'private')) return [3 /*break*/, 1];
                    ctx.reply('Бот працює лише в чаті.');
                    return [3 /*break*/, 12];
                case 1:
                    _a = !(0, isForward_1.isForward)(ctx);
                    if (!_a) return [3 /*break*/, 3];
                    return [4 /*yield*/, (0, isAllowedChat_1.isAllowedChat)(ctx)];
                case 2:
                    _a = (_b.sent());
                    _b.label = 3;
                case 3:
                    if (!_a) return [3 /*break*/, 12];
                    return [4 /*yield*/, (0, isAdmin_1.isAdmin)(ctx)];
                case 4:
                    if (!!(_b.sent())) return [3 /*break*/, 11];
                    if (!(ctx.message.text !== undefined ||
                        ctx.message.caption !== undefined)) return [3 /*break*/, 11];
                    text = (ctx.message.text || ctx.message.caption).toLowerCase();
                    i = 0;
                    _b.label = 5;
                case 5:
                    if (!(i < pattern.length)) return [3 /*break*/, 11];
                    if (!(text.indexOf(pattern[i]) !== -1)) return [3 /*break*/, 10];
                    if (pattern[i] === 'ее ' && text.indexOf('еее') == 1) {
                        return [3 /*break*/, 11];
                    }
                    _b.label = 6;
                case 6:
                    _b.trys.push([6, 8, , 9]);
                    return [4 /*yield*/, (0, sendMessage_1.sendMessage)(ctx, 'Тут спілкуються українською.')];
                case 7:
                    _b.sent();
                    (0, deleteMessage_1.deleteMessage)(ctx.chat.id, ctx.message.message_id);
                    console.log("Chat: ".concat(ctx.chat.id, " | Author: ").concat(JSON.stringify(ctx.from), "\nText: \n").concat(text, "\nRemoved for this: ").concat(pattern[i]));
                    return [3 /*break*/, 9];
                case 8:
                    error_1 = _b.sent();
                    return [3 /*break*/, 9];
                case 9: return [3 /*break*/, 11];
                case 10:
                    i++;
                    return [3 /*break*/, 5];
                case 11:
                    if (ctx.message.sticker !== undefined) {
                        // stickerHandler();
                        // console.log(ctx.message.sticker.set_name); // this here to check the name in future
                        if (BANNED_PACK.indexOf(ctx.message.sticker.set_name) !== -1) {
                            (0, deleteMessage_1.deleteMessage)(ctx.chat.id, ctx.message.message_id);
                        }
                        if (ctx.message.animation !== undefined) {
                            // gifHandler();
                        }
                    }
                    _b.label = 12;
                case 12: return [2 /*return*/];
            }
        });
    });
}
exports.messageHandler = messageHandler;

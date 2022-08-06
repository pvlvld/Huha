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
var isAdmin_1 = require("./isAdmin");
var isForward_1 = require("./isForward");
var isAllowedChat_1 = require("./isAllowedChat");
var dotenv = __importStar(require("dotenv"));
dotenv.config({ path: "./.env" });
var pattern = ((_a = process.env.PATTERN) === null || _a === void 0 ? void 0 : _a.split(',')) || 'undefined';
if (pattern === 'undefined')
    throw new Error('ruspig pattern undefined');
//both move to the db ↑↓
//only in lowercase
var BANNED_PACK = [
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
var BANNED_GROUP = ['труха'];
var BANNED_FILE_EXT = ['.exe', '.apk'];
var isIllegalFileExt = new RegExp('.(apk|exe)$', 'i');
function messageHandler(ctx) {
    var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l, _m, _o, _p, _q;
    return __awaiter(this, void 0, void 0, function () {
        var text, i, currentFileName, i, title, i;
        return __generator(this, function (_r) {
            switch (_r.label) {
                case 0:
                    if (((_a = ctx.chat) === null || _a === void 0 ? void 0 : _a.type) === 'private') {
                        ctx.reply('Бот працює лише в чаті.');
                        return [2 /*return*/];
                    }
                    return [4 /*yield*/, (0, isAllowedChat_1.isAllowedChat)(ctx)];
                case 1:
                    if (!(_r.sent()))
                        return [2 /*return*/];
                    return [4 /*yield*/, (0, isAdmin_1.isAdmin)(ctx)];
                case 2:
                    if (_r.sent())
                        return [2 /*return*/];
                    if (!(0, isForward_1.isForward)(ctx)) {
                        if (!!((_b = ctx.msg) === null || _b === void 0 ? void 0 : _b.text) || !!((_c = ctx.msg) === null || _c === void 0 ? void 0 : _c.caption)) {
                            text = (_d = (ctx.msg.text || ctx.msg.caption)) === null || _d === void 0 ? void 0 : _d.toLowerCase();
                            if (!text)
                                return [2 /*return*/];
                            for (i = 0; i < pattern.length; i++) {
                                if (text.indexOf(pattern[i]) !== -1) {
                                    if (pattern[i] === 'ее ' && text.indexOf('еее') !== 1)
                                        break; //Exception
                                    if (pattern[i] === 'ии ' && text.indexOf('иии') !== 1)
                                        break; //Exception
                                    (0, sendMessage_1.sendMessage)(ctx, 'Тут спілкуються українською.').then(function () {
                                        ctx.deleteMessage().catch(function (error) {
                                            console.error(error);
                                        });
                                    });
                                    console.log("Chat: ".concat((_e = ctx.chat) === null || _e === void 0 ? void 0 : _e.id, " | Author: ").concat(JSON.stringify(ctx.from), "\nText: \n").concat(text, "\nRemoved for this: ").concat(pattern[i]));
                                    break;
                                }
                            }
                        }
                    }
                    if (!!((_g = (_f = ctx.msg) === null || _f === void 0 ? void 0 : _f.sticker) === null || _g === void 0 ? void 0 : _g.set_name)) {
                        // stickerHandler();
                        ctx.msg.sticker.set_name = ctx.msg.sticker.set_name.toLowerCase();
                        if (BANNED_PACK.indexOf(ctx.msg.sticker.set_name) !== -1) {
                            ctx.deleteMessage();
                            console.log("Stick: ".concat(ctx.msg.sticker.set_name, "\nFrom: ").concat(JSON.stringify(ctx.from)));
                            return [2 /*return*/];
                        }
                    }
                    if (!!((_h = ctx.msg) === null || _h === void 0 ? void 0 : _h.animation)) {
                        // gifHandler();
                        return [2 /*return*/];
                    }
                    if (!!((_k = (_j = ctx.msg) === null || _j === void 0 ? void 0 : _j.document) === null || _k === void 0 ? void 0 : _k.file_name)) {
                        currentFileName = ctx.msg.document.file_name.toLowerCase();
                        for (i = 0; i < BANNED_FILE_EXT.length; i++) {
                            if (currentFileName === null || currentFileName === void 0 ? void 0 : currentFileName.endsWith(BANNED_FILE_EXT[i])) {
                                ctx.deleteMessage();
                                break;
                            }
                        }
                    }
                    if (((_m = (_l = ctx.msg) === null || _l === void 0 ? void 0 : _l.forward_from_chat) === null || _m === void 0 ? void 0 : _m.type) !== 'private' &&
                        !!((_p = (_o = ctx.msg) === null || _o === void 0 ? void 0 : _o.forward_from_chat) === null || _p === void 0 ? void 0 : _p.title)) {
                        title = (_q = ctx.msg) === null || _q === void 0 ? void 0 : _q.forward_from_chat.title.toLowerCase();
                        for (i = 0; i < BANNED_GROUP.length; i++) {
                            if (title.indexOf(BANNED_GROUP[i]) !== -1) {
                                ctx.deleteMessage();
                                break;
                            }
                        }
                        return [2 /*return*/];
                    }
                    return [2 /*return*/];
            }
        });
    });
}
exports.messageHandler = messageHandler;

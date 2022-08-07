"use strict";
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
Object.defineProperty(exports, "__esModule", { value: true });
exports.messageHandler = void 0;
var isAdmin_1 = require("../helpers//isAdmin");
var isForward_1 = require("../helpers//isForward");
var isAllowedChat_1 = require("../helpers/isAllowedChat");
var stickerHandler_1 = require("./stickerHandler");
var fileHandler_1 = require("./fileHandler");
var forwardHandler_1 = require("./forwardHandler");
var textHandler_1 = require("./textHandler");
var gifHandler_1 = require("./gifHandler");
function messageHandler(ctx) {
    var _a, _b, _c, _d, _e, _f, _g, _h, _j, _k, _l, _m;
    return __awaiter(this, void 0, void 0, function () {
        return __generator(this, function (_o) {
            switch (_o.label) {
                case 0:
                    if (((_a = ctx.chat) === null || _a === void 0 ? void 0 : _a.type) === 'private') {
                        ctx.reply('По всім питанням -> @pvlvld');
                        return [2 /*return*/];
                    }
                    return [4 /*yield*/, (0, isAllowedChat_1.isAllowedChat)(ctx)];
                case 1:
                    if (!(_o.sent()))
                        return [2 /*return*/];
                    return [4 /*yield*/, (0, isAdmin_1.isAdmin)(ctx)];
                case 2:
                    if (_o.sent())
                        return [2 /*return*/];
                    if (!(0, isForward_1.isForward)(ctx)) {
                        if (!!((_b = ctx.msg) === null || _b === void 0 ? void 0 : _b.text) || !!((_c = ctx.msg) === null || _c === void 0 ? void 0 : _c.caption)) {
                            (0, textHandler_1.textHandler)(ctx);
                        }
                    }
                    if (!!((_e = (_d = ctx.msg) === null || _d === void 0 ? void 0 : _d.sticker) === null || _e === void 0 ? void 0 : _e.set_name)) {
                        (0, stickerHandler_1.stickerHandler)(ctx);
                    }
                    if (!!((_f = ctx.msg) === null || _f === void 0 ? void 0 : _f.animation)) {
                        (0, gifHandler_1.gifHandler)(ctx);
                        return [2 /*return*/];
                    }
                    if (!!((_h = (_g = ctx.msg) === null || _g === void 0 ? void 0 : _g.document) === null || _h === void 0 ? void 0 : _h.file_name)) {
                        (0, fileHandler_1.fileHandler)(ctx);
                    }
                    if (((_k = (_j = ctx.msg) === null || _j === void 0 ? void 0 : _j.forward_from_chat) === null || _k === void 0 ? void 0 : _k.type) !== 'private' &&
                        !!((_m = (_l = ctx.msg) === null || _l === void 0 ? void 0 : _l.forward_from_chat) === null || _m === void 0 ? void 0 : _m.title)) {
                        (0, forwardHandler_1.forwardHandler)(ctx);
                    }
                    return [2 /*return*/];
            }
        });
    });
}
exports.messageHandler = messageHandler;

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
Object.defineProperty(exports, "__esModule", { value: true });
var bot_1 = require("./helpers/bot");
var messageHandler_1 = require("./helpers/messageHandler");
var dotenv = __importStar(require("dotenv"));
var isReply_1 = require("./helpers/isReply");
var deleteMessage_1 = require("./helpers/deleteMessage");
var isAdmin_1 = require("./helpers/isAdmin");
var sendSocialLinks_1 = require("./commands/sendSocialLinks");
var sendMessage_1 = require("./helpers/sendMessage");
dotenv.config({ path: "./.env" });
var alias = '!';
// TEMP
// Do use Cluster! (and write good code 🥴)
process.on('uncaughtException', function (err) {
    console.error(err);
    console.log('Node NOT Exiting...');
});
// TEMP
function getCommandRegExp(command) {
    return new RegExp("^(".concat(alias).concat(command, ")$"), 'i');
}
bot_1.bot.hears(getCommandRegExp('c'), function (ctx) { return __awaiter(void 0, void 0, void 0, function () {
    return __generator(this, function (_a) {
        console.log(ctx.chat);
        ctx.deleteMessage();
        return [2 /*return*/];
    });
}); });
bot_1.bot.hears(getCommandRegExp('tg'), function (ctx) { return __awaiter(void 0, void 0, void 0, function () {
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0: return [4 /*yield*/, (0, sendMessage_1.sendMessage)(ctx, 'Українізувати тг -> t.me/setlanguage/uk', false)];
            case 1:
                _a.sent();
                ctx.deleteMessage();
                return [2 /*return*/];
        }
    });
}); });
bot_1.bot.hears(getCommandRegExp('s'), function (ctx) { return __awaiter(void 0, void 0, void 0, function () {
    return __generator(this, function (_a) {
        if (ctx.chat.id !== -1001610224897)
            return [2 /*return*/]; //чек чи це група Поліни. Тимчасовий костиль.
        (0, sendSocialLinks_1.sendSocialLinks)(ctx);
        return [2 /*return*/];
    });
}); });
bot_1.bot.hears(getCommandRegExp('d'), function (ctx) { return __awaiter(void 0, void 0, void 0, function () {
    return __generator(this, function (_a) {
        switch (_a.label) {
            case 0: return [4 /*yield*/, (0, isAdmin_1.isAdmin)(ctx)];
            case 1:
                if (!(_a.sent()))
                    return [2 /*return*/];
                if (!(0, isReply_1.isReply)(ctx))
                    return [2 /*return*/];
                ctx.deleteMessage();
                (0, deleteMessage_1.deleteMessage)(ctx.chat.id, ctx.msg.reply_to_message.message_id);
                return [2 /*return*/];
        }
    });
}); });
bot_1.bot.on('message', function (ctx) { return __awaiter(void 0, void 0, void 0, function () {
    return __generator(this, function (_a) {
        try {
            (0, messageHandler_1.messageHandler)(ctx);
        }
        catch (error) {
            console.error(error);
        }
        return [2 /*return*/];
    });
}); });
bot_1.bot.start({ drop_pending_updates: true });

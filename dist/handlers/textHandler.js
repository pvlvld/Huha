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
exports.textHandler = void 0;
var sendMessage_1 = require("../helpers//sendMessage");
var dotenv = __importStar(require("dotenv"));
dotenv.config({ path: "./.env" });
if (process.env.PATTERN === undefined)
    throw new Error('ruspig pattern must be defined');
var pattern = (_a = process.env.PATTERN) === null || _a === void 0 ? void 0 : _a.split(',');
function textHandler(ctx) {
    var _a, _b;
    if (ctx.msg === undefined)
        return;
    var messageText = (_a = (ctx.msg.text || ctx.msg.caption)) === null || _a === void 0 ? void 0 : _a.toLowerCase();
    if (!messageText)
        return;
    for (var i = 0; i < pattern.length; i++) {
        if (messageText.indexOf(pattern[i]) !== -1) {
            if (pattern[i] === 'ее ' && messageText.indexOf('еее') !== 1)
                break; //Exception
            if (pattern[i] === 'ии ' && messageText.indexOf('иии') !== 1)
                break; //Exception
            (0, sendMessage_1.sendMessage)(ctx, 'Тут спілкуються українською.').then(function () {
                ctx.deleteMessage().catch(function (error) {
                    console.error(error);
                });
            });
            console.log("Chat: ".concat((_b = ctx.chat) === null || _b === void 0 ? void 0 : _b.id, " | Author: ").concat(JSON.stringify(ctx.from), "\nText: \n").concat(messageText, "\nRemoved for this: ").concat(pattern[i]));
            break;
        }
    }
}
exports.textHandler = textHandler;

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
    if (ctx.update.message.chat.type === 'private') {
        ctx.reply('Бот працює лише в чаті.');
    }
    else {
        console.log((0, isForward_1.isForward)(ctx) || !(await (0, isAdmin_1.isAdmin)(ctx)));
        if (!(0, isForward_1.isForward)(ctx)) {
            if (!(await (0, isAdmin_1.isAdmin)(ctx))) {
                if (ctx.update.message.text !== undefined) {
                    // textHandler();
                    ctx.update.message.text = ctx.update.message.text.toLowerCase();
                    for (let i = 0; i < pattern.length; i++) {
                        if (ctx.update.message.text.indexOf(pattern[i]) !== -1) {
                            if (pattern[i] === 'ее ' &&
                                ctx.update.message.text.indexOf('еее') == 1) {
                                break;
                            }
                            try {
                                await (0, sendMessage_1.sendMessage)(ctx, 'Тут спілкуються українською.');
                                (0, deleteMessage_1.deleteMessage)(ctx.chat.id, ctx.update.message.message_id);
                                console.log(`Author: ${JSON.stringify(ctx.from)}\nText: \n${ctx.message.text}\n\nRemoved for this: ${pattern[i]}`);
                            }
                            catch (error) { }
                            break;
                        }
                    }
                }
            }
            if (ctx.update.message.sticker !== undefined) {
                // stickerHandler();
                console.log(ctx.update.message.sticker.set_name); // this here to check the name in future
                if (ctx.message.sticker.set_name === 'totallynormalvideostickers') {
                    (0, deleteMessage_1.deleteMessage)(ctx.chat.id, ctx.update.message.message_id);
                }
                if (ctx.update.message.animation !== undefined) {
                    // gifHandler();
                }
            }
        }
    }
}
exports.messageHandler = messageHandler;

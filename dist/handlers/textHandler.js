"use strict";
var _a;
Object.defineProperty(exports, "__esModule", { value: true });
exports.textHandler = void 0;
var sendMessage_1 = require("../helpers//sendMessage");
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

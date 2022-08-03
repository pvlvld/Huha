"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isReply = void 0;
function isReply(ctx) {
    var _a, _b;
    return !!((_b = (_a = ctx.msg) === null || _a === void 0 ? void 0 : _a.reply_to_message) === null || _b === void 0 ? void 0 : _b.message_id);
}
exports.isReply = isReply;

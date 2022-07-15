"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isReply = void 0;
function isReply(ctx) {
    return !!ctx.msg.reply_to_message.message_id;
}
exports.isReply = isReply;

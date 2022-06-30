"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isForward = void 0;
function isForward(ctx) {
    const forwardFromChat = ctx.message && typeof ctx.message.forward_from_chat === 'object';
    return forwardFromChat;
}
exports.isForward = isForward;

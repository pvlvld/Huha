"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isForward = void 0;
function isForward(ctx) {
    return ctx.msg.forward_date !== undefined;
}
exports.isForward = isForward;

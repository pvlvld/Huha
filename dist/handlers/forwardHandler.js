"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.forwardHandler = void 0;
//only in lowercase
//TODO:
// - move to DB
// - title -> group_id
var RESTRICTED_GROUPS = ['труха'];
function forwardHandler(ctx) {
    var _a, _b, _c, _d;
    if (((_b = (_a = ctx.msg) === null || _a === void 0 ? void 0 : _a.forward_from_chat) === null || _b === void 0 ? void 0 : _b.type) === 'private')
        return;
    if (((_d = (_c = ctx.msg) === null || _c === void 0 ? void 0 : _c.forward_from_chat) === null || _d === void 0 ? void 0 : _d.title) === undefined)
        return;
    var title = ctx.msg.forward_from_chat.title.toLowerCase();
    for (var i = 0; i < RESTRICTED_GROUPS.length; i++) {
        if (title.indexOf(RESTRICTED_GROUPS[i]) !== -1) {
            ctx.deleteMessage();
            break;
        }
    }
    return;
}
exports.forwardHandler = forwardHandler;

"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.gifHandler = void 0;
//TODO: move to DB
var RESTRICTED_GIF_LIST = ['AgADpQsAAjTEQVM'];
function gifHandler(ctx) {
    var _a, _b, _c, _d, _e, _f, _g, _h;
    if (process.env.DEBUG === 'true') {
        console.debug("GIF ID: ".concat((_b = (_a = ctx.msg) === null || _a === void 0 ? void 0 : _a.document) === null || _b === void 0 ? void 0 : _b.file_unique_id, "\nFromID: ").concat((_c = ctx.from) === null || _c === void 0 ? void 0 : _c.id, " username: ").concat((_d = ctx.from) === null || _d === void 0 ? void 0 : _d.username));
    }
    if (((_f = (_e = ctx.msg) === null || _e === void 0 ? void 0 : _e.document) === null || _f === void 0 ? void 0 : _f.file_unique_id) === undefined)
        return;
    var gifId = (_h = (_g = ctx.msg) === null || _g === void 0 ? void 0 : _g.document) === null || _h === void 0 ? void 0 : _h.file_unique_id;
    if (RESTRICTED_GIF_LIST.indexOf(gifId) !== -1) {
        ctx.deleteMessage();
        console.log("Restricted GIF\nFrom: ".concat(JSON.stringify(ctx.from)));
        return;
    }
}
exports.gifHandler = gifHandler;

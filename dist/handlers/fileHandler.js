"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.fileHandler = void 0;
//only in lowercase
//TODO: move to DB
var RESTRICTED_FILE_EXT = ['.exe', '.apk'];
function fileHandler(ctx) {
    var _a, _b;
    if (((_b = (_a = ctx.msg) === null || _a === void 0 ? void 0 : _a.document) === null || _b === void 0 ? void 0 : _b.file_name) === undefined)
        return;
    var currentFileName = ctx.msg.document.file_name.toLowerCase();
    for (var i = 0; i < RESTRICTED_FILE_EXT.length; i++) {
        if (currentFileName === null || currentFileName === void 0 ? void 0 : currentFileName.endsWith(RESTRICTED_FILE_EXT[i])) {
            ctx.deleteMessage();
            break;
        }
    }
}
exports.fileHandler = fileHandler;

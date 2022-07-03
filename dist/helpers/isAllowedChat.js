"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isAllowedChat = void 0;
const ALLOWED_CHATS = ['-1001610224897', '-1001607378932'];
async function isAllowedChat(ctx) {
    return ALLOWED_CHATS.indexOf(String(ctx.chat.id)) !== -1;
}
exports.isAllowedChat = isAllowedChat;

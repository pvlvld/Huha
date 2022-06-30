"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.deleteMessage = void 0;
const bot_1 = require("./bot");
async function deleteMessage(chat_id, message_id) {
    try {
        bot_1.bot.telegram.deleteMessage(chat_id, message_id);
    }
    catch (error) {
        console.error(error);
    }
}
exports.deleteMessage = deleteMessage;

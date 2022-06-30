"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.sendMessage = void 0;
const deleteMessage_1 = require("./deleteMessage");
async function sendMessage(ctx, text, selfDestruct = true) {
    try {
        if (ctx.message !== undefined && ctx.chat !== undefined) {
            const message = await ctx.reply(text, {
                reply_to_message_id: ctx.message.message_id,
            });
            try {
                if (selfDestruct === true) {
                    setTimeout(deleteMessage_1.deleteMessage, 30000, message.chat.id, message.message_id);
                }
            }
            catch (error) {
                console.log(error);
            }
        }
    }
    catch (error) {
        console.log(error);
    }
}
exports.sendMessage = sendMessage;

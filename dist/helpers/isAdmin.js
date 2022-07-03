"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.isAdmin = void 0;
// import { bot } from './isForward';
async function isAdmin(ctx) {
    return new Promise((resolve, reject) => {
        if (ctx.from.id === ctx.chat.id)
            resolve(true);
        if (ctx.from.username === 'GroupAnonymousBot') {
            resolve(true);
        }
        if (ctx.message.sender_chat !== undefined &&
            ctx.message.forward_from_chat !== undefined &&
            ctx.message.forward_from_chat.id === ctx.message.sender_chat.id) {
            // resolve(true);
        }
        ctx
            .getChatAdministrators()
            .then((users) => {
            users.forEach((user) => {
                if (user.user.id === ctx.message.from.id) {
                    resolve(true);
                }
            });
            resolve(false);
        })
            .catch(reject);
    });
}
exports.isAdmin = isAdmin;

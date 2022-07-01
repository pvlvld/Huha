'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
exports.isAdmin = void 0;
// import { bot } from './isForward';
async function isAdmin(ctx) {
  return new Promise((resolve, reject) => {
    try {
      if (ctx.from.id === ctx.chat.id) resolve(true);
      if (ctx.from.username === 'GroupAnonymousBot') {
        resolve(true);
      }
      if (
        ctx.update.message.sender_chat !== undefined &&
        ctx.update.message.forward_from_chat !== undefined &&
        ctx.update.message.forward_from_chat.id ===
          ctx.update.message.sender_chat.id
      ) {
        resolve(true);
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
    } catch (error) {
      console.error(error);
    }
  });
}
exports.isAdmin = isAdmin;

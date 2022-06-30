import { isForward } from './isForward';
// import { bot } from './isForward';

export async function isAdmin(ctx: any) {
  return new Promise((resolve, reject) => {
    if (ctx.from.id === ctx.chat.id) resolve(true);
    if (ctx.from.username === 'GroupAnonymousBot') {
      resolve(true);
    }
    if (
      ctx.update.message.sender_chat !== undefined &&
      ctx.update.message.forward_from_chat.id ===
        ctx.update.message.sender_chat.id
    ) {
      resolve(true);
    }
    ctx
      .getChatAdministrators()
      .then((users: any) => {
        users.forEach((user: any) => {
          if (user.user.id === ctx.message.from.id) {
            resolve(true);
          }
        });
        resolve(false);
      })
      .catch(reject);
  });
}

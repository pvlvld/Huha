import { Context } from 'grammy';

export async function isAdmin(ctx: Context) {
  return new Promise((resolve, reject) => {
    if (ctx.from?.id === ctx.chat?.id) resolve(true);
    if (ctx.from?.username === 'GroupAnonymousBot') {
      resolve(true);
    }
    if (
      ctx.msg?.sender_chat !== undefined &&
      ctx.msg.forward_from_chat !== undefined &&
      ctx.msg.forward_from_chat.id === ctx.msg.sender_chat.id
    ) {
      resolve(true);
    }
    ctx
      .getChatAdministrators()
      .then((users: any) => {
        users.forEach((user: any) => {
          if (user.user.id === ctx.from?.id) {
            resolve(true);
          }
        });
        resolve(false);
      })
      .catch((err) => {
        console.log(err);
        resolve(false);
      });
  });
}

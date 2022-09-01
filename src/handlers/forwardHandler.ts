import { Context } from 'grammy';

//only in lowercase
//TODO:
// - move to DB
// - title -> group_id
const RESTRICTED_GROUPS_NAME = ['труха'];

export function forwardHandler(ctx: Context) {
  if (ctx.msg?.forward_from_chat?.type === 'private') return;
  if (ctx.msg?.forward_from_chat?.title === undefined) return;

  const title = ctx.msg.forward_from_chat.title.toLowerCase();
  for (let i = 0; i < RESTRICTED_GROUPS_NAME.length; i++) {
    if (title.indexOf(RESTRICTED_GROUPS_NAME[i]) !== -1) {
      ctx.deleteMessage();
      break;
    }
  }
  return;
}

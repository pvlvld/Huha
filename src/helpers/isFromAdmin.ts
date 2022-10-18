import { Context } from 'grammy';
import { getChatAdmins } from './getChatAdmins';

export async function isFromAdmin(ctx: Context): Promise<boolean> {
  return (
    isFromThisChat(ctx) ||
    isForwardFromThisChat(ctx) ||
    isFromLinkedGroup(ctx) ||
    (await isFromAdminWithDelMsgPerm(ctx)) ||
    (await isFromChatCreator(ctx))
  );
}

function isFromThisChat(ctx: Context): boolean {
  if (!ctx.from?.id || !ctx.chat?.id) return false;
  if (ctx.from.id === ctx.chat.id) return true;
  return false;
}

function isForwardFromThisChat(ctx: Context): boolean {
  if (!ctx.msg?.sender_chat || !ctx.msg.forward_from_chat) return false;
  if (ctx.msg.forward_from_chat.id === ctx.msg.sender_chat.id) return true;
  return false;
}

function isFromLinkedGroup(ctx: Context): boolean {
  if (ctx.from?.username === 'GroupAnonymousBot') return true;
  return false;
}

async function isFromAdminWithDelMsgPerm(ctx: Context): Promise<boolean> {
  if (!ctx.chat) return false;
  const admins = await getChatAdmins(ctx.chat.id);
  if (!admins) return false;

  for (let i = 0; i < admins.length; i++) {
    if (admins[i].user.id === ctx.from?.id && admins[i].status === 'creator') {
      return true;
    }

    if (
      admins[i].user.id === ctx.from?.id &&
      //@ts-expect-error
      admins[i].can_delete_messages === true
    ) {
      return true;
    }
  }
  return false;
}

async function isFromChatCreator(ctx: Context): Promise<boolean> {
  if (!ctx.chat) return false;
  const admins = await getChatAdmins(ctx.chat.id);
  if (!admins) return false;

  for (let i = 0; i < admins.length; i++) {
    if (admins[i].user.id === ctx.from?.id && admins[i].status === 'creator') {
      return true;
    }
  }
  return false;
}

import { getChatAdmins } from './getChatAdmins';
import { getLinkedChannel } from './getLinkedChannel';
import { MyGroupContext } from '../types/context';

export async function isFromAdmin(
  ctx: MyGroupContext,
  ignore_roles?: boolean
): Promise<boolean> {
  return (
    isFromThisChat(ctx) ||
    isForwardFromThisChat(ctx) ||
    isAdmin(ctx, ignore_roles) ||
    (await isFromLinkedChannel(ctx))
  );
}

function isFromThisChat(ctx: MyGroupContext): boolean {
  if (!ctx.msg?.sender_chat) return false;
  if (ctx.msg.sender_chat.id === ctx.chat.id) return true;
  return false;
}

function isForwardFromThisChat(ctx: MyGroupContext): boolean {
  if (!ctx.msg?.sender_chat || !ctx.msg.forward_from_chat) return false;
  if (ctx.msg.forward_from_chat.id === ctx.msg.sender_chat.id) return true;
  return false;
}

async function isAdmin(
  ctx: MyGroupContext,
  include_roles?: boolean
): Promise<boolean> {
  const admins = await getChatAdmins(BigInt(ctx.chat.id));
  if (!admins.size) return false;
  for (const admin of admins) {
    if (admin.id === BigInt(ctx.from?.id || -1)) {
      return (
        admin.status === 'creator' ||
        admin.has_moder_perm === true ||
        (!!include_roles && admin.status === 'administrator')
      );
    }
  }

  return false;
}

async function isFromChatCreator(ctx: MyGroupContext): Promise<boolean> {
  const admins = await getChatAdmins(BigInt(ctx.chat.id));
  if (!admins.size) return false;

  for (const admin of admins) {
    if (admin.id === BigInt(ctx.from?.id || -1) && admin.status === 'creator') {
      return true;
    }
  }

  return false;
}

async function isFromLinkedChannel(ctx: MyGroupContext) {
  if (!ctx.msg?.sender_chat) return false;
  const linked_chat_id = await getLinkedChannel(BigInt(ctx.chat.id));
  return linked_chat_id === ctx.msg.sender_chat.id;
}

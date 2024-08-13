import { getChatAdmins } from "./getChatAdmins";
import { getLinkedChannel } from "./getLinkedChannel";
import { MyContext, MyGroupContext } from "../types/context";
import { DADDY } from "../consts/const";

export async function isFromAdmin(ctx: MyGroupContext): Promise<boolean> {
  return (
    ctx.from?.id === DADDY ||
    isFromThisChat(ctx) ||
    isForwardFromThisChat(ctx) ||
    (await isAdmin(ctx)) ||
    (await isFromLinkedChannel(ctx))
  );
}

const isFromThisChat = (ctx: MyGroupContext): boolean => ctx.msg?.sender_chat?.id === ctx.chat.id;

const isForwardFromThisChat = (ctx: MyContext): boolean =>
  ctx.msg?.forward_origin?.type === "chat" &&
  ctx.msg.forward_origin.sender_chat.id === ctx.msg?.sender_chat?.id;

async function isAdmin(ctx: MyGroupContext): Promise<boolean> {
  const admins = await getChatAdmins(BigInt(ctx.chat.id));
  if (!admins.size) return false;
  for (const admin of admins) {
    if (admin.id === BigInt(ctx.from?.id || -1)) {
      return (
        admin.status === "creator" ||
        admin.has_moder_perm === true ||
        (ctx.chat.settings.ignore_roles && admin.status === "administrator")
      );
    }
  }

  return false;
}

async function isFromChatCreator(ctx: MyGroupContext): Promise<boolean> {
  const admins = await getChatAdmins(BigInt(ctx.chat.id));
  if (!admins.size) return false;

  for (const admin of admins) {
    if (admin.id === BigInt(ctx.from?.id || -1) && admin.status === "creator") {
      return true;
    }
  }

  return false;
}

// TODO: Test how work, if sossible - avoid
const isFromLinkedChannel = async (ctx: MyGroupContext) =>
  ctx.msg?.sender_chat?.id === (await getLinkedChannel(BigInt(ctx.chat.id)));

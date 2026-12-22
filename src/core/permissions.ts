import config from "../config";
import { getChatAdmins } from "../modules/chat-settings/chatSettings";
import { getLinkedChannel } from "../modules/chats/getLinkedChannel";
import type { MyContext, MyGroupContext } from "./context";

export const isOwner = (ctx: MyContext) => ctx.from?.id === config.DADDY;

/** The bot owner, a moderating admin, the chat itself or its linked channel. */
export async function isFromAdmin(ctx: MyGroupContext): Promise<boolean> {
    return (
        isOwner(ctx) ||
        isFromThisChat(ctx) ||
        (await isAdmin(ctx)) ||
        (await isFromLinkedChannel(ctx))
    );
}

// Admins may use !ban, !unban and !mute only in this one chat.
const isModerationChat = (ctx: MyGroupContext) => ctx.chat.id === config.PRIVILEGED_CHAT_ID;
export const mayBan = async (ctx: MyGroupContext) =>
    (isModerationChat(ctx) || isOwner(ctx)) && (await isFromAdmin(ctx));
export const mayMute = async (ctx: MyGroupContext) =>
    isModerationChat(ctx) && (await isFromAdmin(ctx));

const isFromThisChat = (ctx: MyGroupContext): boolean => ctx.msg?.sender_chat?.id === ctx.chat.id;

async function isAdmin(ctx: MyGroupContext): Promise<boolean> {
    const admins = await getChatAdmins(ctx.api, BigInt(ctx.chat.id));
    const admin = admins.get(ctx.from?.id ?? -1);
    if (!admin) return false;
    return (
        admin.status === "creator" ||
        admin.has_moder_perm === true ||
        (ctx.chat.settings.ignore_roles && admin.status === "administrator")
    );
}

// TODO: Test how work, if sossible - avoid
const isFromLinkedChannel = async (ctx: MyGroupContext) => {
    const linkedChannel = await getLinkedChannel(ctx.api, BigInt(ctx.chat.id));
    // Both are undefined for an ordinary member of a chat without a linked channel.
    return linkedChannel !== undefined && ctx.msg?.sender_chat?.id === linkedChannel;
};

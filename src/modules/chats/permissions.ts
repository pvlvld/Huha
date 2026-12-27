import type { MyGroupContext } from "../../core/context";
import { isOwner } from "../../core/permissions";
import { getChatAdmins, getChatOwner } from "./admins.service";
import { getLinkedChannel } from "./linked-channel.service";

// `ignore_roles` gives no rights: it only makes moderation skip any admin, whatever their permissions. Whatever
// acts with the bot's rights (warning buttons, /ru_remove) asks `canModerate`.

/** May delete and restrict: the bot owner, an admin with these rights, the chat itself or its linked channel. */
export const canModerate = (ctx: MyGroupContext) => isTrusted(ctx, false);

/** Whom moderation leaves alone: also any other admin when the chat has `ignore_roles` on. */
export const isFromAdmin = (ctx: MyGroupContext) => isTrusted(ctx, ctx.chat.settings.ignore_roles);

/** The bot owner in any chat, the chat's owner in their own. An owner who writes anonymously is not recognized. */
export const isFromChatOwner = async (ctx: MyGroupContext) =>
    isOwner(ctx) ||
    (await getChatOwner(ctx.api, BigInt(ctx.chat.id)))?.id === BigInt(ctx.from?.id ?? 0);

async function isTrusted(ctx: MyGroupContext, anyAdmin: boolean): Promise<boolean> {
    return (
        isOwner(ctx) ||
        isFromThisChat(ctx) ||
        (await isAdmin(ctx, anyAdmin)) ||
        (await isFromLinkedChannel(ctx))
    );
}

/** The chat the message was sent as. A join is about who joined, not about the chat that added them. */
const sentAs = (ctx: MyGroupContext) =>
    ctx.msg?.new_chat_members ? undefined : ctx.msg?.sender_chat?.id;

const isFromThisChat = (ctx: MyGroupContext): boolean => sentAs(ctx) === ctx.chat.id;

async function isAdmin(ctx: MyGroupContext, anyAdmin: boolean): Promise<boolean> {
    const admins = await getChatAdmins(ctx.api, BigInt(ctx.chat.id));
    const admin = admins.get(ctx.from?.id ?? -1);
    if (!admin) return false;
    return (
        admin.status === "creator" ||
        admin.has_moder_perm === true ||
        (anyAdmin && admin.status === "administrator")
    );
}

const isFromLinkedChannel = async (ctx: MyGroupContext) => {
    // Only a message sent as a channel can come from it: nothing is looked up for the others.
    const sender = sentAs(ctx);
    return (
        sender !== undefined && sender === (await getLinkedChannel(ctx.api, BigInt(ctx.chat.id)))
    );
};

import type { MyGroupContext } from "../../core/context";
import { isOwner } from "../../core/permissions";
import { getChatAdmins } from "./getChatAdmins";
import { getLinkedChannel } from "./getLinkedChannel";

/** The bot owner, a moderating admin, the chat itself or its linked channel. */
export async function isFromAdmin(ctx: MyGroupContext): Promise<boolean> {
    return (
        isOwner(ctx) ||
        isFromThisChat(ctx) ||
        (await isAdmin(ctx)) ||
        (await isFromLinkedChannel(ctx))
    );
}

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

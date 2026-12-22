import config from "../../config";
import type { MyGroupContext } from "../../core/context";
import { isOwner } from "../../core/permissions";
import { isFromAdmin } from "../chats";

// Admins may use !ban, !unban and !mute only in this one chat.
const isModerationChat = (ctx: MyGroupContext) => ctx.chat.id === config.PRIVILEGED_CHAT_ID;
export const mayBan = async (ctx: MyGroupContext) =>
    (isModerationChat(ctx) || isOwner(ctx)) && (await isFromAdmin(ctx));
export const mayMute = async (ctx: MyGroupContext) =>
    isModerationChat(ctx) && (await isFromAdmin(ctx));

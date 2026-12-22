import type { Context, NextFunction } from "grammy";

/** A message sent on behalf of a chat carries a stand-in user: give that user the chat's identity. */
export async function fixChannelID(ctx: Context, next: NextFunction) {
    if (!ctx.senderChat || !ctx.from) return await next();
    ctx.from.id = ctx.senderChat.id;
    if (ctx.senderChat.title) ctx.from.first_name = ctx.senderChat.title;
    if (ctx.senderChat.username) ctx.from.username = ctx.senderChat.username;
    return await next();
}

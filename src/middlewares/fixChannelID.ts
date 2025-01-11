import type { Context, NextFunction } from "grammy";

export async function fixChannelID(ctx: Context, next: NextFunction) {
    if (!ctx.senderChat || !ctx.from) return await next();
    ctx.from.id = ctx.senderChat.id;
    ctx.senderChat.title ? (ctx.from.first_name = ctx.senderChat.title) : null;
    ctx.senderChat.username ? (ctx.from.username = ctx.senderChat.username) : null;
    return await next();
}

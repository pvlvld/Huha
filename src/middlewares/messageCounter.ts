import type { NextFunction } from "grammy";
import type { MyContext } from "../core/context";
import MessageStats from "../utils/messageStats";

export async function updateCounter(ctx: MyContext, next: NextFunction) {
    if (ctx.txt !== undefined || ctx.msg?.animation || ctx.msg?.document) {
        MessageStats.count_msg();
    }
    await next();
}

import type { Context, NextFunction } from "grammy";

const afterSeconds = 60;

function dateInSeconds() {
    return Math.round(Date.now() / 1000);
}

export async function ignoreOldMessages(ctx: Context, next: NextFunction) {
    // ctx.msg falls back to callbackQuery.message, whose date is when the bot sent it, not when the button was pressed
    if (ctx.callbackQuery || !ctx.msg) return await next();

    // An edited message keeps the date it was first sent
    if (dateInSeconds() - (ctx.msg.edit_date ?? ctx.msg.date) < afterSeconds) {
        return await next();
    }
}

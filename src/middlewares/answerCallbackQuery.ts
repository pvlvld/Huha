import type { NextFunction } from "grammy";
import type { MyContext } from "../types/context";

/**
 * Menus with `autoAnswer: false` show their own pop-ups, but not every button of theirs has one, and `back` and
 * `submenu` have none. Answers whatever was left unanswered, so that no button keeps spinning.
 */
export async function answerCallbackQueryIfNotAnswered(ctx: MyContext, next: NextFunction) {
    if (!ctx.callbackQuery) return next();

    let answered = false;
    ctx.api.config.use((prev, method, payload, signal) => {
        if (method === "answerCallbackQuery") answered = true;
        return prev(method, payload, signal);
    });

    try {
        await next();
    } finally {
        if (!answered) await ctx.answerCallbackQuery().catch(() => {});
    }
}

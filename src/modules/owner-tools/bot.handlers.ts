import type { LanguageCode } from "@grammyjs/types";
import { GrammyError, type HearsContext } from "grammy";
import type { MyContext, MyGroupContext } from "../../core/context";
import { logger } from "../../core/logger";
import { getStatusText, resetMetrics } from "../moderation";
import { BOT_NAME_FORMAT, botNameUpdated, PONG, pingTime } from "./owner-tools.texts";

/** `!status` shows the detection speed, `!status reset` clears the samples. */
export async function showStatus(ctx: HearsContext<MyGroupContext>) {
    const reset = ctx.message?.text?.trim().split(/\s+/)[1]?.toLowerCase() === "reset";
    if (reset) resetMetrics();

    await ctx
        .reply(reset ? "metrics reset" : getStatusText(), {
            reply_parameters: { message_id: ctx.msg.message_id },
        })
        .catch(() => {});
}

export async function ping(ctx: HearsContext<MyGroupContext>) {
    const start = Date.now();
    await ctx.reply(PONG);
    await ctx.reply(pingTime(Date.now() - start));
}

/** `!setLocaleBotName <name> <language code>` */
export async function setLocaleBotName(ctx: HearsContext<MyContext>) {
    if (!ctx.msg.text) return;
    const words = ctx.msg.text.split(" ");
    if (words.length < 3) {
        return ctx.reply(BOT_NAME_FORMAT);
    }

    const name = words.slice(1, -1).join(" ");
    try {
        // Telegram rejects an unknown code, and the owner is shown its answer.
        const language_code = words.at(-1) as LanguageCode;
        if (await ctx.api.setMyName(name, { language_code }))
            return ctx.reply(botNameUpdated(name));
    } catch (error) {
        logger.error(error);
        if (error instanceof GrammyError) await ctx.reply(error.description);
    }
}

/** `!hforward <chat id>`, as a reply to the message to forward. */
export async function forwardToChat(ctx: HearsContext<MyGroupContext>) {
    const original = ctx.msg.reply_to_message;
    if (!original) return ctx.reply("Reply to a message to forward it.");

    const targetChatId = ctx.txt!.split(" ")[1];
    if (!targetChatId) return ctx.reply("Usage: !hforward <chat_id>");

    try {
        await ctx.api.forwardMessage(targetChatId, ctx.chat.id, original.message_id);
    } catch (e) {
        await ctx.reply(`Forward failed: ${(e as Error).message}`);
    }
}

import type { HearsContext } from "grammy";
import type { MyGroupContext } from "../../core/context";

export async function hforward(ctx: HearsContext<MyGroupContext>) {
    if (!ctx.msg.reply_to_message) {
        return ctx.reply("Reply to a message to forward it.");
    }
    const text_parts = ctx.txt!.split(" ");
    text_parts.shift(); // remove !hforward
    const targetChatId = text_parts[0];
    if (!targetChatId) {
        return ctx.reply("Usage: !hforward <chat_id>");
    }
    try {
        await ctx.api.forwardMessage(
            targetChatId,
            ctx.chat.id,
            ctx.msg.reply_to_message.message_id,
        );
    } catch (e) {
        await ctx.reply(`Forward failed: ${(e as Error).message}`);
    }
}

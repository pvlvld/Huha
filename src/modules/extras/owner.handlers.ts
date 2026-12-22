import type { ReactionTypeEmoji } from "@grammyjs/types";
import type { HearsContext } from "grammy";
import type { MyGroupContext } from "../../core/context";
import { logger } from "../../core/logger";

/** `!r <emoji>`: the bot reacts to the replied message. */
export async function react(ctx: HearsContext<MyGroupContext>) {
    ctx.deleteMessage().catch(() => {});

    const target = ctx.msg.reply_to_message;
    // Telegram refuses what is not a reaction emoji, so it is not checked here.
    const emoji = ctx.msg.text?.split(" ")[1] as ReactionTypeEmoji["emoji"] | undefined;
    if (!target || emoji === undefined) return;

    await ctx.api
        .setMessageReaction(ctx.chat.id, target.message_id, [{ type: "emoji", emoji }])
        .catch((e) => logger.error(e));
}

/** `!e <text>`: the bot says it instead of the owner. */
export async function echo(ctx: HearsContext<MyGroupContext>) {
    ctx.deleteMessage().catch(() => {});

    await ctx
        .reply(ctx.txt!.split(" ").slice(1).join(" "), {
            reply_parameters: {
                allow_sending_without_reply: true,
                message_id: ctx.msg.reply_to_message?.message_id || -1,
            },
        })
        .catch(() => {});
}

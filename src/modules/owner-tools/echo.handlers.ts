import type { HearsContext } from "grammy";
import type { MyGroupContext } from "../../core/context";

/** `!echo <text>`: the bot says it instead of the owner. */
export async function echo(ctx: HearsContext<MyGroupContext>) {
    ctx.deleteMessage().catch(() => {});

    const text = ctx.txt!.slice("!echo".length).trim();
    if (!text) return;
    await ctx
        .reply(text, {
            reply_parameters: {
                allow_sending_without_reply: true,
                message_id: ctx.msg.reply_to_message?.message_id || -1,
            },
        })
        .catch(() => {});
}

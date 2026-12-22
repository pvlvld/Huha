import config from "../../config";
import { logger } from "../../core/logger";
import { GroupTextContext } from "../../core/context";

async function react(ctx: GroupTextContext) {
    if (ctx.from.id !== config.DADDY) {
        return;
    }

    ctx.deleteMessage().catch((e) => {});

    if (!ctx.msg.reply_to_message) return;
    const reaction = ctx.msg.text?.split(" ")[1];

    if (reaction === undefined) {
        return;
    }

    await ctx.api
        .setMessageReaction(ctx.chat.id, ctx.msg.reply_to_message.message_id, [
            { type: "emoji", emoji: reaction as any },
        ])
        .catch((e) => {
            logger.error(e);
        });
}

export { react };

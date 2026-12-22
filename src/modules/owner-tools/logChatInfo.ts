import { logger } from "../../core/logger";
import config from "../../config";
import { deleteMessage } from "../moderation/deleteMessage";
import { MyGroupContext } from "../../core/context";

export async function logChatInfo(ctx: MyGroupContext) {
    if (!ctx.msg || ctx.from?.id !== config.DADDY) return;

    deleteMessage(ctx.api, BigInt(ctx.chat.id), ctx.msg.message_id);
    logger.info(ctx.chat);
    logger.info("");
    logger.info(await ctx.getChatMember(ctx.me.id));
}

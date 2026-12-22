import type { MyGroupContext } from "../../core/context";
import { logger } from "../../core/logger";
import { parseTargetId } from "../moderation/banUser";
import config from "../../config";

export async function wipeUser(ctx: MyGroupContext) {
    if (!ctx.msg?.text) return;
    if (ctx.from?.id !== config.DADDY) return;

    const chat_id = ctx.chat.id;
    const command = ctx.msg.text;
    const target_id = parseTargetId(command, ctx.msg);

    if (!target_id) return;

    // Telegram cannot delete the messages of a channel in bulk.
    const ban =
        target_id < 0
            ? ctx.api.banChatSenderChat(chat_id, target_id)
            : ctx.api.banChatMember(chat_id, target_id, { until_date: 0, revoke_messages: true });
    ban.catch((error) => {
        logger.error(error);
    });
}

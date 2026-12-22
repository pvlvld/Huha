import type { MyGroupContext } from "../types/context";
import { bot } from "../bot";
import { parseTargetId } from "./banUser";
import { DADDY } from "../consts/const";

export async function wipeUser(ctx: MyGroupContext) {
    if (!ctx.msg?.text) return;
    if (ctx.from?.id !== DADDY) return;

    const chat_id = ctx.chat.id;
    const command = ctx.msg.text;
    const target_id = parseTargetId(command, ctx.msg);

    if (!target_id) return;

    // Telegram cannot delete the messages of a channel in bulk.
    const ban =
        target_id < 0
            ? bot.api.banChatSenderChat(chat_id, target_id)
            : bot.api.banChatMember(chat_id, target_id, { until_date: 0, revoke_messages: true });
    ban.catch((error) => {
        console.log(error);
    });
}

import type { Message } from "@grammyjs/types";
import type { MyGroupContext } from "../../core/context";
import { reportError } from "../../core/errors";
import { isReply } from "../../core/is-reply";
import { BAN_FAILED, BAN_USAGE, MUTE_USAGE } from "./moderation.texts";
import { sendMessage } from "./send-message.service";

// Who may use these is checked where they are mounted.

export async function banUser(ctx: MyGroupContext) {
    if (!ctx.msg?.text) return;

    const chat_id = ctx.chat.id;
    const { message_id } = ctx.msg;
    const target_id = parseTargetId(ctx.msg.text, ctx.msg);
    const { reply_remove, reply_ttl } = ctx.chat.settings;

    if (!target_id) {
        await sendMessage(message_id, ctx, BAN_USAGE, reply_remove, reply_ttl);
        return;
    }
    const ban =
        target_id < 0
            ? ctx.api.banChatSenderChat(chat_id, target_id)
            : ctx.api.banChatMember(chat_id, target_id);
    ban.catch((error) => {
        reportError(ctx.api, error, ctx.chat, banUser.name);
        sendMessage(message_id, ctx, BAN_FAILED, reply_remove, reply_ttl);
    });
}

export function unbanUser(ctx: MyGroupContext) {
    const targetId = parseTargetId(ctx.txt!, ctx.msg!);
    if (!targetId) return;
    // Without `only_if_banned` Telegram removes a member who is not banned.
    const unban =
        targetId < 0
            ? ctx.unbanChatSenderChat(targetId)
            : ctx.unbanChatMember(targetId, { only_if_banned: true });
    unban.catch(() => {});
    return ctx.deleteMessage();
}

export async function muteUser(ctx: MyGroupContext) {
    if (!ctx.msg?.text) return;

    // Unlike `!ban`, takes the id only from the command, never from a replied message.
    const target_id = Number(ctx.msg.text.split(" ", 2)[1]);

    if (!target_id) {
        await sendMessage(ctx.msg.message_id, ctx, MUTE_USAGE, ctx.chat.settings.reply_remove, 30);
        return;
    }

    ctx.api
        .restrictChatMember(ctx.chat.id, target_id, { can_send_messages: false })
        .catch(() => {});
}

/** An id in the command wins over the replied message. A negative id is a channel. */
export function parseTargetId(command: string, message: Message): number | undefined {
    const argument = Number(command.split(/\s+/, 2)[1]);
    if (!Number.isNaN(argument)) return argument;
    if (!isReply(message)) return undefined;

    const { sender_chat, is_automatic_forward, from } = message.reply_to_message!;
    // For a message sent as a channel, `from` is a service account shared by all channels.
    if (sender_chat && sender_chat.id !== message.chat.id && !is_automatic_forward)
        return sender_chat.id;

    return Number(from?.id);
}

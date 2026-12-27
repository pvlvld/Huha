import type { Message } from "@grammyjs/types";
import type { MyGroupContext } from "../../core/context";
import { reportError } from "../../core/errors";
import { isReply } from "../../core/is-reply";
import { logger } from "../../core/logger";
import { BAN_FAILED, BAN_USAGE } from "./moderation.texts";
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
        reportError(error, ctx.chat, banUser.name);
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
    return ctx.deleteMessage().catch(() => {});
}

/** Bans the target and deletes everything they wrote. */
export function wipeUser(ctx: MyGroupContext) {
    if (!ctx.msg!.text) return;
    const targetId = parseTargetId(ctx.msg!.text, ctx.msg!);
    if (!targetId) return;

    // Telegram cannot delete the messages of a channel in bulk.
    const ban =
        targetId < 0
            ? ctx.api.banChatSenderChat(ctx.chat.id, targetId)
            : ctx.api.banChatMember(ctx.chat.id, targetId, {
                  until_date: 0,
                  revoke_messages: true,
              });
    ban.catch((error) => logger.error(error));
}

/** Deletes the command and the message it replies to. */
export function deleteReplied(ctx: MyGroupContext) {
    ctx.deleteMessage().catch((err) => reportError(err, ctx.chat, deleteReplied.name));

    if (!isReply(ctx.msg!)) return;
    ctx.api
        .deleteMessage(ctx.chat.id, ctx.msg!.reply_to_message!.message_id)
        .catch((error) => logger.error(error));
}

/** An id in the command wins over the replied message. A negative id is a channel. */
function parseTargetId(command: string, message: Message): number | undefined {
    const argument = Number(command.split(/\s+/, 2)[1]);
    if (!Number.isNaN(argument)) return argument;
    if (!isReply(message)) return undefined;

    const { sender_chat, is_automatic_forward, from } = message.reply_to_message!;
    // For a message sent as a channel, `from` is a service account shared by all channels.
    if (sender_chat && sender_chat.id !== message.chat.id && !is_automatic_forward)
        return sender_chat.id;

    return Number(from?.id);
}

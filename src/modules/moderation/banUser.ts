import type { MyGroupContext } from "../../core/context";
import type { Message } from "@grammyjs/types";
import { reportError } from "../../core/errors";
import { isFromAdmin } from "../../core/permissions";
import { isReply } from "../../core/isReply";
import { sendMessage } from "./sendMessage";
import { getChatSettings } from "../chat-settings/chatSettings";

// TODO:
// - possibility to temporary ban user
// - check bot ban permissions

export async function banUser(ctx: MyGroupContext) {
    if (!ctx.msg?.text) return;
    if (!(await isFromAdmin(ctx))) return;

    const chat_id = ctx.chat.id;
    const command = ctx.msg.text;
    const target_id = parseTargetId(command, ctx.msg);
    const chat_settings = await getChatSettings(ctx.api, BigInt(chat_id), true);

    if (!target_id) {
        await sendMessage(
            ctx.msg.message_id,
            ctx,
            `Не вдалося розпізнати ID.\nКоманда повинна мати формат: !ban 123456..\nОтримати ID можна через бота:\n@chatIDrobot`,
            chat_settings.reply_remove,
            chat_settings.reply_ttl,
        );
        return;
    }
    const ban =
        target_id < 0
            ? ctx.api.banChatSenderChat(chat_id, target_id)
            : ctx.api.banChatMember(chat_id, target_id);
    ban.catch((error) => {
        reportError(ctx.api, error, ctx.chat, banUser.name);
        sendMessage(
            //@ts-expect-error
            ctx.msg.message_id,
            ctx,
            `Не вдалося заблокувати вказаний ID.\nОтримати ID можна через бота:\n@chatIDrobot`,
            chat_settings.reply_remove,
            chat_settings.reply_ttl,
        );
    });
}

/** An id in the command wins over the replied message. A negative id is a channel. */
export function parseTargetId(command: string, message: Message): number | undefined {
    const cmd_elements: any[] = command.split(/\s+/, 2);
    if (!isNaN(cmd_elements[1])) return Number(cmd_elements[1]);
    if (!isReply(message)) return undefined;

    const { sender_chat, is_automatic_forward, from } = message.reply_to_message!;
    // For a message sent as a channel, `from` is a service account shared by all channels.
    if (sender_chat && sender_chat.id !== message.chat.id && !is_automatic_forward)
        return sender_chat.id;

    return Number(from?.id);
}

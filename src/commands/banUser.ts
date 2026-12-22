import type { MyGroupContext } from "../types/context";
import type { Message } from "@grammyjs/types";
import { bot } from "../bot";
import { errorHandler } from "../handlers/errorHandler";
import { isFromAdmin } from "../helpers/isFromAdmin";
import { isReply } from "../helpers/isReply";
import { sendMessage } from "../helpers/sendMessage";
import { getChatSettings } from "../helpers/chatSettings";

// TODO:
// - possibility to temporary ban user
// - check bot ban permissions

export async function banUser(ctx: MyGroupContext) {
    if (!ctx.msg?.text) return;
    if (!(await isFromAdmin(ctx))) return;

    const chat_id = ctx.chat.id;
    const command = ctx.msg.text;
    const target_id = parseTargetId(command, ctx.msg);
    const chat_settings = await getChatSettings(BigInt(chat_id), true);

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
            ? bot.api.banChatSenderChat(chat_id, target_id)
            : bot.api.banChatMember(chat_id, target_id);
    ban.catch((error) => {
        errorHandler(error, ctx.chat, banUser.name);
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

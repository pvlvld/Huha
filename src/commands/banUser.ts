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
            chat_settings.reply_ttl
        );
        return;
    }
    bot.api.banChatMember(chat_id, target_id).catch((error) => {
        errorHandler(error, ctx.chat, banUser.name);
        sendMessage(
            //@ts-expect-error
            ctx.msg.message_id,
            ctx,
            `Не вдалося заблокувати вказаний ID.\nОтримати ID можна через бота:\n@chatIDrobot`,
            chat_settings.reply_remove,
            chat_settings.reply_ttl
        );
    });
}

function parseTargetId(command: string, message: Message): number | undefined {
    const cmd_elements: any[] = command.split(/\s+/, 2);
    if (!isNaN(cmd_elements[1])) return Number(cmd_elements[1]);
    if (isReply(message)) return Number(message.reply_to_message?.from?.id);

    return undefined;
}

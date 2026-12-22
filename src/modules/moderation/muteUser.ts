import type { MyGroupContext } from "../../core/context";
import { isFromAdmin } from "../../core/permissions";
import { sendMessage } from "./sendMessage";
import { getChatSettings } from "../chat-settings/chatSettings";

// TODO:
// - possibility to temporary mute user
// - check bot restrict permissions

export async function muteUser(ctx: MyGroupContext) {
    if (!ctx.msg?.text) return;
    if (!(await isFromAdmin(ctx))) return;

    const chat_id = ctx.chat.id;
    const command = ctx.msg.text;
    const target_id = parseTargetId(command);
    const chat_settings = await getChatSettings(ctx.api, BigInt(chat_id), true);

    if (!target_id) {
        await sendMessage(
            ctx.msg.message_id,
            ctx,
            `Не вдалося розпізнати ID.\nКоманда повинна мати формат: !mute 123456..\nОтримати ID можна через бота:\n@Get_Channel_User_Telegram_ID_Bot`,
            chat_settings.reply_remove,
            30,
        );
        return;
    }

    ctx.api.restrictChatMember(chat_id, target_id, { can_send_messages: false }).catch(() => {});
}

function parseTargetId(command: string): number | undefined {
    const cmd_elements: any[] = command.split(" ", 2);
    return !isNaN(cmd_elements[1]) ? Number(cmd_elements[1]) : undefined;
}

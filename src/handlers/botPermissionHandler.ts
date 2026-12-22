import type { Chat, ChatMember, ChatMemberAdministrator } from "@grammyjs/types";
import { bot } from "../bot";

export async function botPermissionHandler(chat: Chat) {
    const BOT_INFO: ChatMemberAdministrator | ChatMember | void = await bot.api.getChatMember(
        chat.id,
        bot.botInfo.id,
    );

    if (BOT_INFO.status === "member") {
        bot.api
            .sendMessage(
                chat.id,
                "Щоб мати змогу видаляти російську та захистити чат у випадку рейду росіян, боту потрібні права адміністратора.",
            )
            .catch((e) => {});
    }

    if (BOT_INFO.status === "administrator" && BOT_INFO.can_delete_messages === false) {
        bot.api
            .sendMessage(chat.id, "Боту потрібні права на видалення повідомлень.")
            .catch((e) => {});
    }

    return BOT_INFO;
}

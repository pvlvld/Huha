import type { Chat, ChatMember } from "grammy/types";
import type { IAdminRecord } from "./chats.types";

export const GREETING = "Слава Україні!";

export const settingsHint = (botUsername: string | undefined) =>
    `За замовчуванням адміністратори чату ігноруються, змінити це та інші налаштування можна в [діалозі з ботом.](tg://resolve?domain=${botUsername})`;

export const NEEDS_ADMIN_RIGHTS =
    "Щоб мати змогу видаляти російську та захистити чат у випадку рейду росіян, боту потрібні права адміністратора.";

export const NEEDS_DELETE_RIGHT = "Боту потрібні права на видалення повідомлень.";

// The two reports below go to the bot's owner.
export const newChatReport = (
    chat: Chat.GroupChat | Chat.SupergroupChat,
    owner: IAdminRecord | undefined,
    botMember: ChatMember,
) => `
        New Chat:

        Title: ${chat.title}
        @${(chat.type !== "group" && chat.username) || "-"}
        ID: ${chat.id}


        Owner:
        Name: ${owner ? `[${owner.name}](tg://user?id=${owner.id})` : "-"}
        Tag: @${owner?.username || "-"}
      
      Status: ${botMember.status || "-"}
      Can delMsg: ${botMember.status == "administrator" ? botMember.can_delete_messages : "-"}`;

export const leftChatReport = (chat_id: bigint, admins: Iterable<IAdminRecord>) => {
    let list = "";
    for (const admin of admins) list += `${admin.name}\n${admin.username}\n${admin.id}\n\n`;
    return `Leave group id: ${chat_id}\n\nAdmins:\n${list}`;
};

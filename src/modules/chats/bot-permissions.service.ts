import type { Api } from "grammy";
import type { ChatMember } from "grammy/types";
import type { IGroupAdministratorPermissions } from "./chats.types";
import CACHE from "./cache";

export function toBotPermissions(member: ChatMember): Partial<IGroupAdministratorPermissions> {
    if (member.status !== "administrator") return {};
    const { user, status, ...permissions } = member;
    return permissions;
}

/** `fresh` asks Telegram even when the rights are known. */
export async function getBotPermissions(
    api: Api,
    bot_id: number,
    chat_id: number | bigint,
    fresh = false,
) {
    const permissions =
        (fresh ? undefined : CACHE.bot.permissions.get(chat_id)) ??
        toBotPermissions(await api.getChatMember(Number(chat_id), bot_id));
    // Set on a hit too, which keeps a chat that is in use cached.
    CACHE.bot.permissions.set(chat_id, permissions);

    return permissions;
}

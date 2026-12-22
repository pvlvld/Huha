import type { Api } from "grammy";
import { GroupAdministratorPermissions } from "../types/chatAdmin";
import CACHE from "../core/cache";
import chatMemberToAdminPermissions from "../utils/chatMemberToAdminPermissions";

async function getBotPermissions(api: Api, bot_id: number, chat_id: number | bigint) {
    let permissions: Partial<GroupAdministratorPermissions> | undefined =
        CACHE.bot.permissions.get(chat_id);

    if (!permissions) {
        permissions = chatMemberToAdminPermissions(
            await api.getChatMember(Number(chat_id), bot_id),
        );
    }
    CACHE.bot.permissions.set(chat_id, permissions);

    return permissions;
}

export default getBotPermissions;

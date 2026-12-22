import { bot } from "../bot";
import { GroupAdministratorPermissions } from "../types/chatAdmin";
import CACHE from "../utils/cache";
import chatMemberToAdminPermissions from "../utils/chatMemberToAdminPermissions";

async function getBotPermissions(chat_id: number | bigint) {
    let permissions: Partial<GroupAdministratorPermissions> | undefined =
        CACHE.bot.permissions.get(chat_id);

    if (!permissions) {
        permissions = chatMemberToAdminPermissions(
            await bot.api.getChatMember(Number(chat_id), bot.botInfo.id),
        );
    }
    CACHE.bot.permissions.set(chat_id, permissions);

    return permissions;
}

export default getBotPermissions;

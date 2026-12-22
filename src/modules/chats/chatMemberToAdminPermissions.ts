import type { ChatMember } from "grammy/types";
import type { GroupAdministratorPermissions } from "./chatAdmin.types";

function chatMemberToAdminPermissions(
    chatMember: ChatMember,
): Partial<GroupAdministratorPermissions> {
    if (chatMember.status === "administrator") {
        return (({ user, status, ...chatMember }) => chatMember)(chatMember);
    }
    return {};
}

export default chatMemberToAdminPermissions;

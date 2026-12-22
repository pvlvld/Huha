import type { ChatMember } from "grammy/types";
import type { ChatAdmin, IAdminRecord, IChatAdmins } from "./chats.types";

export const isAdminMember = (member: ChatMember): member is ChatAdmin =>
    member.status === "administrator" || member.status === "creator";

export function toAdminRecord(admin: ChatAdmin): IAdminRecord {
    return {
        id: BigInt(admin.user.id),
        name: `${admin.user.first_name} ${admin.user.last_name || ""}`.trim(),
        username: admin.user.username || null,
        status: admin.status,
        has_moder_perm:
            admin.status === "creator" || (admin.can_delete_messages && admin.can_restrict_members),
    };
}

export function toAdminMap(admins: ChatAdmin[]): IChatAdmins {
    return new Map(admins.map((admin) => [admin.user.id, toAdminRecord(admin)]));
}

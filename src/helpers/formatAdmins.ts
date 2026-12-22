import type { AdminInputWithPerm, IChatAdmins } from "../types/db";
import type { ChatAdmin } from "../types/chatAdmin";

export function formatAdmin(admin: ChatAdmin): AdminInputWithPerm {
    return {
        id: BigInt(admin.user.id),
        name: `${admin.user.first_name} ${admin.user.last_name || ""}`.trim(),
        username: admin.user.username || null,
        status: admin.status,
        has_moder_perm:
            admin.status === "creator" || (admin.can_delete_messages && admin.can_restrict_members),
    };
}

export function formatAdminMany(admins: ChatAdmin[]): IChatAdmins {
    return new Map(admins.map((admin) => [admin.user.id, formatAdmin(admin)]));
}

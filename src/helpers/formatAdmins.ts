import type { AdminInputWithPerm } from "../types/db";
import type { ChatAdmin } from "../types/chatAdmin";

export function formatAdmin(admin: ChatAdmin): AdminInputWithPerm {
    return Array.from(formatAdminMany([admin]))[0];
}

export function formatAdminMany(admins: ChatAdmin[]): Set<AdminInputWithPerm> {
    return new Set(
        admins.map((admin) => {
            return {
                id: BigInt(admin.user.id),
                name: `${admin.user.first_name} ${admin.user.last_name || ""}`.trim(),
                username: admin.user.username || null,
                status: admin.status,
                has_moder_perm:
                    admin.status === "creator" ||
                    (admin.can_delete_messages && admin.can_restrict_members),
            };
        }),
    );
}

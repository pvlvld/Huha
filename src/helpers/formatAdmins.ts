import type { Admin } from '../consts/types';
import type { AdminInput } from '../types/db';
import type { ChatAdmin } from '../types/chatAdmin';

export function formatAdmin(admin: Admin | ChatAdmin): AdminInput {
  return Array.from(formatAdminMany([admin]))[0];
}

export function formatAdminMany(
  admins: Admin[] | ChatAdmin[]
): Set<AdminInput> {
  return new Set(
    admins
      .map((admin) => {
        return {
          name: `${admin.user.first_name} ${admin.user.last_name || ''}`.trim(),
          id: admin.user.id,
          username: admin.user.username,
          status: admin.status,
          can_delete_messages:
            admin.status === 'creator' || admin.can_delete_messages,
        };
      })
      .filter((admin) => admin.can_delete_messages)
  );
}

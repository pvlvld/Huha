import type { AdminInput, AdminInputWithPerm } from "../types/db";

export function filterAdminsByModerPerm(
  admins: Set<AdminInputWithPerm>,
): Set<AdminInput> {
  return new Set([...admins].filter((admin) => admin.has_moder_perm));
}

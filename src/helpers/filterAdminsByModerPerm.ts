import type { AdminInput } from '../types/db';

export function filterAdminsByModerPerm(
  admins: Set<AdminInput>
): Set<AdminInput> | undefined {
  return new Set([...admins].filter((admin) => admin.has_moder_perm));
}

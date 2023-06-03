import NodeCache from 'node-cache';
import type { AdminInput } from '../types/db';
import type { ChatSettings } from '../types/settings';
/**
 * group_id: group_title}
 */
type AdminGroups = {
  [id: number]: string;
};

const Cache = new NodeCache({
  stdTTL: 300,
  checkperiod: 10,
  maxKeys: 5000,
});

// Grop admins
export function setAdmins(chat_id: number, admins: Set<AdminInput>) {
  if (!admins.size) return false;
  return Cache.set(getCacheKey.admins(chat_id), admins, 0);
}

export function getAdmins(chat_id: number): Set<AdminInput> {
  return Cache.get(getCacheKey.admins(chat_id)) || new Set([]);
}

// Group settings
export function setSettings(
  chat_id: number,
  settings: Partial<ChatSettings> | 'default'
) {
  return Cache.set(getCacheKey.settings(chat_id), settings, 0);
}

export function getSetings(
  chat_id: number
): Partial<ChatSettings> | 'default' | undefined {
  return Cache.get(getCacheKey.settings(chat_id));
}

// Group other
export function remGroup(chat_id: number) {
  Cache.del(getCacheKey.admins(chat_id));
  Cache.del(getCacheKey.settings(chat_id));
}

// Admin groups
export function setAdminGroups(admin_id: number, groups: AdminGroups) {
  return Cache.set(getCacheKey.adminGroups(admin_id), groups, 60);
}

export function getAdminGroups(admin_id: number): AdminGroups {
  return Cache.get(getCacheKey.adminGroups(admin_id)) || {};
}

const getCacheKey = {
  settings: (chat_id: number) => `${chat_id}_settings`,
  admins: (chat_id: number) => `${chat_id}_admins`,
  adminGroups: (admin_id: number) => `${admin_id}_groups`,
};

export default Cache;

import type { GroupAdministratorPermissions } from '../types/chatAdmin';
import type { AdminInputWithPerm } from '../types/db';
import type { ChatSettings } from '../types/settings';
import NodeCache from 'node-cache';

/**
 * group_id: group_title
 */
type AdminGroups = {
  [id: number]: string;
};

const Cache = new NodeCache({
  stdTTL: 300,
  checkperiod: 10,
  maxKeys: 15000,
});

// Grop admins

export function setAdmins(chat_id: bigint, admins: Set<AdminInputWithPerm>) {
  if (!admins.size) return false;
  return Cache.set(getCacheKey.admins(chat_id), admins, 0);
}

export function getAdmins(chat_id: bigint): Set<AdminInputWithPerm> {
  return Cache.get(getCacheKey.admins(chat_id)) || new Set([]);
}

// Group settings
export function setSettings(
  chat_id: bigint,
  settings: Partial<ChatSettings> | 'default'
) {
  return Cache.set(getCacheKey.settings(chat_id), settings, 0);
}

export function getSetings(
  chat_id: bigint
): Partial<ChatSettings> | 'default' | undefined {
  return Cache.get(getCacheKey.settings(chat_id));
}

// Group other
export function remGroup(chat_id: bigint) {
  getAdmins(chat_id).forEach((admin) => delAdminGroups(admin.id));
  Cache.del(getCacheKey.admins(chat_id));
  Cache.del(getCacheKey.settings(chat_id));
}

// Admin groups
export function setAdminGroups(admin_id: bigint, groups: AdminGroups) {
  return Cache.set(getCacheKey.adminGroups(admin_id), groups, 300);
}

export function getAdminGroups(admin_id: bigint): AdminGroups {
  return Cache.get(getCacheKey.adminGroups(admin_id)) || {};
}

export function delAdminGroups(admin_id: bigint) {
  return Cache.del(getCacheKey.adminGroups(admin_id));
}

// Stats
export function setChatMemberCount(
  chat_id: number | bigint,
  members_count: number,
  ttl_seconds: number
) {
  return Cache.set(
    getCacheKey.chatMembersCount(BigInt(chat_id)),
    members_count,
    ttl_seconds
  );
}

export function getChatMemberCount(
  chat_id: number | bigint
): number | undefined {
  return Cache.get(getCacheKey.chatMembersCount(BigInt(chat_id)) ?? undefined);
}

// Bot permissions
export function setBotPermissions(
  chat_id: bigint,
  permissions: Partial<GroupAdministratorPermissions>
) {
  return Cache.set(getCacheKey.botPermissions(chat_id), permissions, 180);
}

export function getBotPermissions(
  chat_id: bigint
): Partial<GroupAdministratorPermissions> | undefined {
  return Cache.get(getCacheKey.botPermissions(chat_id));
}

const getCacheKey = {
  settings: (chat_id: bigint) => `${chat_id}_settings`,
  admins: (chat_id: bigint) => `${chat_id}_admins`,
  adminGroups: (admin_id: bigint) => `${admin_id}_groups`,
  chatMembersCount: (chat_id: bigint) => `${chat_id}_mc`,
  botPermissions: (chat_id: bigint) => `${chat_id}_bot_perm`,
};

export default Cache;

import type { Context } from 'grammy';
import * as Cache from '../utils/cache';
import * as DB from '../db/admin';
import { Group } from '@prisma/client';
import { menu_settings } from '../UI/menus/bot/settings';

export async function privateChatHandler(ctx: Context) {
  ctx.reply('🇺🇦', { reply_markup: menu_settings });
}

type AdminGroups = {
  [id: number]: string;
};

export async function getAdminGroups(admin_id: bigint) {
  let groups: AdminGroups = {};

  groups = Cache.getAdminGroups(admin_id);

  if (Object.keys(groups).length > 0) return groups;

  const db_groups = await DB.getAdminGroups(admin_id);

  if (db_groups.length) {
    groups = convertGroupsToAdminGroups(db_groups);
    Cache.setAdminGroups(admin_id, groups);
    return groups;
  }

  return groups;
}

export async function isGroupAdmin(
  user_id: bigint,
  group_id: bigint
): Promise<boolean> {
  const groups = await getAdminGroups(user_id);

  if (!Object.keys(groups).length) return false;

  return Object.hasOwn(groups, Number(group_id));
}

function convertGroupsToAdminGroups(groups_arr: Group[]): AdminGroups {
  let groups: AdminGroups = {};

  groups_arr.forEach((group) => (groups[Number(group.id)] = group.name));

  return groups;
}

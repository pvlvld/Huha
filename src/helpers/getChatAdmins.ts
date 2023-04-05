import type { AdminInput } from '../types/db';
import { bot } from '../bot';
import * as cache from '../utils/cache';
import { formatAdminMany } from './formatAdmins';
import * as dbAdmin from '../db/admin';
import { Admin } from '@prisma/client';

export async function getChatAdmins(chat_id: number): Promise<Set<AdminInput>> {
  let admins = cache.getAdmins(chat_id);

  if (!admins.size) {
    const api_admins = await bot.api
      .getChatAdministrators(chat_id)
      .catch((e) => {
        return undefined;
      });

    if (api_admins) {
      admins = formatAdminMany(api_admins);
    }
  }

  if (!admins.size) {
    let db_admins = await dbAdmin.getMany(chat_id);

    if (db_admins) {
      return convertDbAdmins(db_admins);
    }
  }

  return admins;
}

function convertDbAdmins(db_admins: Admin[]): Set<AdminInput> {
  return new Set(
    db_admins.map((admin) => {
      return {
        id: Number(admin.id),
        name: admin.name,
        username: admin.username || 'undefined',
        status: admin.status,
        has_moder_perm: admin.has_moder_perm,
      } as AdminInput;
    })
  );
}

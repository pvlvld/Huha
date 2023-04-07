import type { AdminInput } from '../types/db';
import type { Admin } from '@prisma/client';
import { bot } from '../bot';
import * as cache from '../utils/cache';
import { formatAdminMany } from './formatAdmins';
import * as dbAdmin from '../db/admin';
import { formatChatWithUniqueSettings } from './chatSettings';

export async function getChatAdmins(chat_id: number): Promise<Set<AdminInput>> {
  let admins = cache.getAdmins(chat_id);

  if (!admins.size) {
    const api_admins = await bot.api
      .getChatAdministrators(chat_id)
      .catch((e) => {});

    if (api_admins) {
      admins = formatAdminMany(api_admins);
      const group = '';
      await Promise.all(
        [...admins].map(async (admin) => {
          return await dbAdmin.upsertWithGroup(
            admin,
            await formatChatWithUniqueSettings(await bot.api.getChat(chat_id))
          );
        })
      ).catch((e) => {
        console.log(e);
      });

      cache.setAdmins(chat_id, admins);
      return admins;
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

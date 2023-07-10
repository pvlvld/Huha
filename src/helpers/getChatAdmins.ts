import type { AdminInputWithPerm } from '../types/db';
import { bot } from '../bot';
import * as cache from '../utils/cache';
import { formatAdminMany } from './formatAdmins';
import * as dbAdmin from '../db/admin';
import { formatChatWithUniqueSettings } from './chatSettings';

export async function getChatAdmins(
  chat_id: bigint
): Promise<Set<AdminInputWithPerm>> {
  let admins = cache.getAdmins(chat_id);

  if (!admins.size) {
    const api_admins = await bot.api
      .getChatAdministrators(Number(chat_id))
      .catch((e) => {});

    if (api_admins) {
      admins = formatAdminMany(api_admins);
      await Promise.all(
        [...admins].map(async (admin) => {
          return await dbAdmin.upsertAdminWithGroup(
            admin,
            await formatChatWithUniqueSettings(
              await bot.api.getChat(Number(chat_id))
            )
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
    let db_admins = await dbAdmin.getManyWithPerm(chat_id);

    if (db_admins) {
      return new Set(db_admins);
    }
  }

  return admins;
}

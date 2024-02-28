import type { AdminInputWithPerm } from "../types/db";
import { bot } from "../bot";
import { formatAdminMany } from "./formatAdmins";
import * as dbAdmin from "../db/admin";
import { formatChatWithUniqueSettings } from "./chatSettings";
import CACHE from "../utils/cache";

// TODO: fix case when in the chat zero admins
export async function getChatAdmins(
  chat_id: bigint,
): Promise<Set<AdminInputWithPerm>> {
  let admins = getChatAdminsCache(chat_id);

  if (!admins.size) {
    admins = await getChatAdminsApi(chat_id);

    if (admins.size) {
      // if no admins in the cache, then this is a new group or the bot restarted
      // add them to the cache and upsert to the database
      await upsertAdminsToDb(admins, chat_id);
      CACHE.chat.admins.set(chat_id, admins);

      return admins;
    }

    // return admins from the DB in case there some problem with Telegram API
    admins = await getChatAdminsDb(chat_id);
    CACHE.chat.admins.set(chat_id, admins);
  }

  return admins;
}

export function getChatAdminsCache(chat_id: bigint): Set<AdminInputWithPerm> {
  return CACHE.chat.admins.get(chat_id);
}

export async function getChatAdminsApi(
  chat_id: bigint,
): Promise<Set<AdminInputWithPerm>> {
  return formatAdminMany(
    (
      (await bot.api.getChatAdministrators(Number(chat_id)).catch((e) => {})) ||
      []
    ).filter((admin) => !admin.user.is_bot),
  );
}

export async function getChatAdminsDb(
  chat_id: bigint,
): Promise<Set<AdminInputWithPerm>> {
  return new Set(await dbAdmin.getManyWithPerm(chat_id));
}

async function upsertAdminsToDb(
  admins: Set<AdminInputWithPerm>,
  chat_id: bigint,
) {
  const group = await formatChatWithUniqueSettings(
    await bot.api.getChat(Number(chat_id)),
  );

  return await Promise.all(
    [...admins].map(async (admin) => {
      return await dbAdmin.upsertAdminWithGroup(admin, group);
    }),
  ).catch((e) => {
    console.log(e);
  });
}

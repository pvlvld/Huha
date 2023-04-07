import { ChatMemberUpdated } from '@grammyjs/types';
import { getChatAdmins } from '../helpers/getChatAdmins';
import * as cache from '../utils/cache';
import { AdminInput } from '../types/db';
import { formatAdmin } from '../helpers/formatAdmins';
import * as dbAdmin from '../db/admin';
import { filterAdminsByModerPerm } from '../helpers/filterAdminsByModerPerm';
import { formatChatWithUniqueSettings } from '../helpers/chatSettings';
import { bot } from '../bot';

export async function adminUpdateHandler(
  chatMember: ChatMemberUpdated
): Promise<void> {
  if (
    !['administrator', 'creator'].includes(chatMember.new_chat_member.status) &&
    !['administrator', 'creator'].includes(chatMember.old_chat_member.status)
  )
    return;
  if (chatMember.old_chat_member.user.is_bot) return;

  const admins = await getChatAdmins(chatMember.chat.id);
  if (!admins.size) return;
  await updateAdmins(admins, chatMember.chat.id, chatMember);
}

async function updateAdmins(
  admins: Set<AdminInput>,
  chat_id: number,
  chatMember: ChatMemberUpdated
): Promise<Set<AdminInput>> {
  const newAdmin = chatMember.new_chat_member;
  const oldAdmin = chatMember.old_chat_member;

  // Do nothing if creator leave
  if (oldAdmin.status === 'creator' && newAdmin.status === 'left')
    return admins;

  // Upsert creator if they join / updated
  if (newAdmin.status === 'creator') {
    const adminInput = formatAdmin(newAdmin);
    upsertAdmin(adminInput, admins, chat_id);
    return admins;
  }

  if (newAdmin.status === 'administrator') {
    const adminInput = formatAdmin(newAdmin);

    // Remove old cached permissions if has
    for (const admin of admins) {
      if (admin.id === newAdmin.user.id) {
        await removeAdmin(admin, admins, chat_id);
        break;
      }
    }

    // Return admins without updated admin if they dont have moder perms
    if (!adminInput.has_moder_perm) {
      return admins;
    }

    // Add new permissions
    if (adminInput.has_moder_perm) {
      await upsertAdmin(adminInput, admins, chat_id);
      return admins;
    }
  }

  // Remove permissions if no longer admin
  for (const admin of admins) {
    if (admin.id === oldAdmin.user?.id) {
      await removeAdmin(admin, admins, chat_id);
      break;
    }
  }

  return admins;
}

async function upsertAdmin(
  new_admin: AdminInput,
  admins: Set<AdminInput>,
  chat_id: number
) {
  const old_admin = findAdminInSet(new_admin.id, admins);
  if (old_admin) {
    await removeAdmin(old_admin, admins, chat_id);
  }

  admins.add(new_admin);
  admins = filterAdminsByModerPerm(admins);
  cache.setAdmins(chat_id, admins);
  await dbAdmin.upsertWithGroup(
    new_admin,
    await formatChatWithUniqueSettings(await bot.api.getChat(chat_id))
  );
}

async function removeAdmin(
  old_admin: AdminInput,
  admins: Set<AdminInput>,
  chat_id: number
) {
  admins.delete(old_admin);
  admins = filterAdminsByModerPerm(admins);
  cache.setAdmins(chat_id, admins);
  await dbAdmin.remove(old_admin.id);
}

function findAdminInSet(
  admin_id: number,
  admins: Set<AdminInput>
): AdminInput | undefined {
  for (const admin of admins) {
    if (admin.id === admin_id) {
      return admin;
    }
  }
  return undefined;
}

import { ChatMemberUpdated } from '@grammyjs/types';
import { getChatAdmins } from '../helpers/getChatAdmins';
import * as cache from '../utils/cache';
import { AdminInput } from '../types/db';
import { formatAdmin } from '../helpers/formatAdmins';
import * as dbAdmin from '../db/admin';

export async function adminUpdateHandler(
  chatMember: ChatMemberUpdated
): Promise<void> {
  if (
    !['administrator', 'creator'].includes(chatMember.new_chat_member.status) &&
    !['administrator', 'creator'].includes(chatMember.old_chat_member.status)
  ) {
    return;
  }

  const admins: Set<AdminInput> = await getChatAdmins(chatMember.chat.id);
  if (!admins.size) return;
  updateAdmins(admins, chatMember.chat.id, chatMember);
}

function updateAdmins(
  admins: Set<AdminInput>,
  chat_id: number,
  chatMember: ChatMemberUpdated
): Set<AdminInput> {
  const newAdmin = chatMember.new_chat_member;
  const oldAdmin = chatMember.old_chat_member;

  // Add creator if they join
  if (newAdmin.status === 'creator') {
    const adminInput = formatAdmin(newAdmin);
    admins.add(adminInput);
    cache.setAdmins(chat_id, admins);
    dbAdmin.upsertAndConnectGroup(adminInput, chat_id);
    return admins;
  }

  if (newAdmin.status === 'administrator') {
    const adminInput = formatAdmin(newAdmin);

    // Remove old cached permissions if has
    for (const admin of admins) {
      if (admin.id === newAdmin.user.id) {
        admins.delete(admin);
        break;
      }
    }

    // Return admins without updated admin if they dont have moder perms
    if (!adminInput || !adminInput.has_moder_perm) return admins;

    // Add new permissions
    if (adminInput.has_moder_perm) {
      upsertAdmin(adminInput, admins, chat_id);
      return admins;
    }
  }

  // Remove permissions if no longer admin
  for (const admin of admins) {
    if (admin.id === oldAdmin.user?.id) {
      removeAdmin(admin, admins, chat_id);
      break;
    }
  }

  return admins;
}

function upsertAdmin(
  admin: AdminInput,
  admins: Set<AdminInput>,
  chat_id: number
) {
  removeAdmin(admin, admins, chat_id);

  admins.add(admin);
  cache.setAdmins(chat_id, admins);
  dbAdmin.upsertAndConnectGroup(admin, chat_id);
}

function removeAdmin(
  admin: AdminInput,
  admins: Set<AdminInput>,
  chat_id: number
) {
  admins.delete(admin);
  cache.setAdmins(chat_id, admins);
  dbAdmin.remove(admin.id);
}

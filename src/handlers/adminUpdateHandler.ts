import { ChatMemberUpdated } from '@grammyjs/types';
import { getChatAdmins } from '../helpers/getChatAdmins';
import Cache from '../utils/cache';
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
    admins.add(formatAdmin(newAdmin));
    Cache.set(`${chat_id}_admins`, admins, 0);
    dbAdmin.createAdminAndConnectGroup(formatAdmin(newAdmin), chat_id);
    return admins;
  }

  if (newAdmin.status === 'administrator') {
    for (const admin of admins) {
      // Remove old cached permissions if has
      if (admin.id === newAdmin.user.id) {
        admins.delete(admin);
        break;
      }
    }
    // Add new permissions
    admins.add(formatAdmin(newAdmin));
    Cache.set(`${chat_id}_admins`, admins, 0);
    dbAdmin.update(formatAdmin(newAdmin));
    return admins;
  }

  // Remove permissions if no longer admin
  if (oldAdmin.status === 'administrator') {
    for (const admin of admins) {
      if (admin.id === oldAdmin.user?.id) {
        admins.delete(admin);
        Cache.set(`${chat_id}_admins`, admins, 0);
        dbAdmin.remove(admin.id);
        return admins;
      }
    }
  }

  return admins;
}

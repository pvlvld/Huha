import { ChatMemberUpdated } from '@grammyjs/types';
import { Admin } from '../consts/types';
import { getChatAdmins } from '../helpers/getChatAdmins';
import Cache from '../utils/cache';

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
  admins: Set<Admin>,
  chat_id: number,
  chatMember: ChatMemberUpdated
): Set<Admin> {
  const newAdmin = chatMember.new_chat_member;
  const oldAdmin = chatMember.old_chat_member;

  // Add creator if they join
  if (newAdmin.status === 'creator') {
    admins.add(newAdmin);
    Cache.set(`${chat_id}_admins`, admins, 0);
    return admins;
  }

  if (newAdmin.status === 'administrator') {
    for (const admin of admins) {
      // Remove old cached permissions if has
      if (admin.user.id === newAdmin.user.id) {
        admins.delete(admin);
        admins.add(newAdmin);
        Cache.set(`${chat_id}_admins`, admins, 0);
        return admins;
      }
    }
    // Add new permissions
    admins.add(newAdmin);
    Cache.set(`${chat_id}_admins`, admins, 0);
    return admins;
  }

  // Remove cached permissions if no longer admin
  if (oldAdmin.status === 'administrator') {
    for (const admin of admins) {
      if (admin.user.id === oldAdmin.user?.id) {
        admins.delete(admin);
        Cache.set(`${chat_id}_admins`, admins, 0);
        return admins;
      }
    }
  }

  return admins;
}

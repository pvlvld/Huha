import type { AdminInput, AdminInputWithPerm } from '../types/db';
import type { ChatMemberUpdated } from '@grammyjs/types';
import { getChatAdmins } from '../helpers/getChatAdmins';
import { formatAdmin } from '../helpers/formatAdmins';
import * as cache from '../utils/cache';
import * as dbAdmin from '../db/admin';
import { formatChatWithUniqueSettings } from '../helpers/chatSettings';
import { bot } from '../bot';
import chatMemberToAdminPermissions from '../utils/chatMemberToAdminPermissions';

export async function adminUpdateHandler(
  chatMember: ChatMemberUpdated
): Promise<void> {
  // Update cached bot perm if needed
  if (
    chatMember.from.id === bot.botInfo.id &&
    cache.getBotPermissions(BigInt(chatMember.chat.id))
  ) {
    cache.setBotPermissions(
      BigInt(chatMember.chat.id),
      chatMemberToAdminPermissions(chatMember.new_chat_member)
    );
  }

  if (
    !['administrator', 'creator'].includes(chatMember.new_chat_member.status) &&
    !['administrator', 'creator'].includes(chatMember.old_chat_member.status)
  )
    return;
  if (chatMember.old_chat_member.user.is_bot) return;

  const admins = await getChatAdmins(BigInt(chatMember.chat.id));
  if (!admins.size) return;
  await updateAdmins(admins, BigInt(chatMember.chat.id), chatMember);
}

async function updateAdmins(
  admins: Set<AdminInputWithPerm>,
  chat_id: bigint,
  chatMember: ChatMemberUpdated
): Promise<Set<AdminInput>> {
  const newAdmin = chatMember.new_chat_member;
  const oldAdmin = chatMember.old_chat_member;

  // Reset admin chats if status changed
  if (newAdmin.status !== oldAdmin.status) {
    cache.delAdminGroups(BigInt(newAdmin.user.id));
  }

  // Do nothing if creator leave
  if (oldAdmin.status === 'creator' && newAdmin.status === 'left') {
    return admins;
  }

  // Upsert creator if they join / updated
  if (newAdmin.status === 'creator') {
    const adminInput = formatAdmin(newAdmin);
    upsertAdmin(adminInput, admins, chat_id);

    return admins;
  }

  if (newAdmin.status === 'administrator') {
    const adminInput = formatAdmin(newAdmin);
    // Add new permissions
    await upsertAdmin(adminInput, admins, chat_id);

    return admins;
  }

  // Remove permissions if no longer admin
  for (const admin of admins) {
    if (admin.id === BigInt(oldAdmin.user.id)) {
      await removeAdmin(admin, admins, chat_id);
      break;
    }
  }

  return admins;
}

async function upsertAdmin(
  new_admin: AdminInputWithPerm,
  admins: Set<AdminInputWithPerm>,
  chat_id: bigint
) {
  const old_admin = findAdminInSet(new_admin.id, admins);
  if (old_admin) {
    admins.delete(old_admin);
    cache.setAdmins(chat_id, admins);
  }

  admins.add(new_admin);
  cache.setAdmins(chat_id, admins);
  const group = await formatChatWithUniqueSettings(
    await bot.api.getChat(Number(chat_id))
  );
  await dbAdmin.upsertAdminWithGroup(new_admin, group);
}

async function removeAdmin(
  old_admin: AdminInputWithPerm,
  admins: Set<AdminInputWithPerm>,
  chat_id: bigint
) {
  admins.delete(old_admin);
  cache.setAdmins(chat_id, admins);
  await dbAdmin.remove(old_admin.id);
}

function findAdminInSet(admin_id: bigint, admins: Set<AdminInputWithPerm>) {
  for (const admin of admins) {
    if (admin.id === admin_id) {
      return admin;
    }
  }
  return undefined;
}

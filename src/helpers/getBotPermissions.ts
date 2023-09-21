import { bot } from '../bot';
import * as Cache from '../utils/cache';
import { GroupAdministratorPermissions } from '../types/chatAdmin';
import chatMemberToAdminPermissions from '../utils/chatMemberToAdminPermissions';

async function getBotPermissions(chat_id: bigint) {
  let permissions: Partial<GroupAdministratorPermissions> | undefined =
    Cache.getBotPermissions(chat_id);

  if (!permissions) {
    permissions = chatMemberToAdminPermissions(
      await bot.api.getChatMember(Number(chat_id), bot.botInfo.id)
    );
    Cache.setBotPermissions(chat_id, permissions);
  }

  return permissions;
}

export default getBotPermissions;

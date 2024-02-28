import { ChatMemberUpdated } from "@grammyjs/types";
import CACHE from "../utils/cache";
import chatMemberToAdminPermissions from "../utils/chatMemberToAdminPermissions";

function botUpdateHandler(chatMember: ChatMemberUpdated) {
  return CACHE.bot.permissions.set(
    BigInt(chatMember.chat.id),
    chatMemberToAdminPermissions(chatMember.new_chat_member),
  );
}

export default botUpdateHandler;

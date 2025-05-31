import { ChatMemberUpdated } from "@grammyjs/types";
import CACHE from "../utils/cache";
import chatMemberToAdminPermissions from "../utils/chatMemberToAdminPermissions";
import { getChatAdmins, getChatAdminsApi } from "../helpers/getChatAdmins";
import { updateAdmins } from "./adminUpdateHandler";

async function botUpdateHandler(chatMember: ChatMemberUpdated) {
    const admins = await getChatAdminsApi(BigInt(chatMember.chat.id));
    if (!admins.size) return;
    await updateAdmins(admins, BigInt(chatMember.chat.id), chatMember);

    return CACHE.bot.permissions.set(
        BigInt(chatMember.chat.id),
        chatMemberToAdminPermissions(chatMember.new_chat_member)
    );
}

export default botUpdateHandler;

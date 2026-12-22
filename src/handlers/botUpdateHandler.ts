import type { ChatMemberUpdated } from "@grammyjs/types";
import type { Api } from "grammy";
import CACHE from "../core/cache";
import chatMemberToAdminPermissions from "../utils/chatMemberToAdminPermissions";
import { getChatAdminsApi } from "../helpers/getChatAdmins";
import { updateAdmins } from "./adminUpdateHandler";

async function botUpdateHandler(api: Api, chatMember: ChatMemberUpdated) {
    const admins = await getChatAdminsApi(api, BigInt(chatMember.chat.id));
    if (!admins) return;
    await updateAdmins(api, admins, BigInt(chatMember.chat.id), chatMember);

    return CACHE.bot.permissions.set(
        BigInt(chatMember.chat.id),
        chatMemberToAdminPermissions(chatMember.new_chat_member),
    );
}

export default botUpdateHandler;

import type { GroupChat } from "./groupChat.types";
import type { Api } from "grammy";
import { getChatAdmins } from "./getChatAdmins";
import CACHE from "./cache";

export async function botJoinHandler(api: Api, chat: GroupChat) {
    const admins = await getChatAdmins(api, BigInt(chat.id));

    admins.forEach((admin) => CACHE.admin.chats.del(admin.id));
}

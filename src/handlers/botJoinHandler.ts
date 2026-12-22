import type { GroupChat } from "../types/groupChat";
import { bot } from "../bot";
import { getChatAdmins } from "../helpers/getChatAdmins";
import CACHE from "../utils/cache";

export async function botJoinHandler(chat: GroupChat) {
    const admins = await getChatAdmins(BigInt(chat.id));

    admins.forEach((admin) => CACHE.admin.chats.del(admin.id));
}

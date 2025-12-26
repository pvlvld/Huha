import type { GroupChat } from "../types/groupChat";
import { bot } from "../bot";
import { getChatAdmins } from "../helpers/getChatAdmins";
import CACHE from "../utils/cache";

export const CHAT_BLACKLIST = [-1001000000508, -1001000000509, 1000000510, 1000000511];

export async function botJoinHandler(chat: GroupChat) {
    // if (CHAT_BLACKLIST.includes(chat.id)) bot.api.leaveChat(chat.id);

    const admins = await getChatAdmins(BigInt(chat.id));

    admins.forEach((admin) => CACHE.admin.chats.del(admin.id));
}

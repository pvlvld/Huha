import { bot } from "../bot";
import { DADDY } from "../consts/const";
import * as dbGroup from "../db/group";
import { getChatAdmins } from "../helpers/getChatAdmins";
import CACHE from "../utils/cache";

export async function botLeaveHandler(chat_id: bigint) {
    await bot.api
        .sendMessage(
            DADDY,
            `Leave group id: ${chat_id}\n\nAdmins:\n${await getAdminsString(chat_id)}`,
        )
        .catch(() => {});

    dbGroup.remove(chat_id);
    CACHE.chat.del_chat(chat_id);
}

async function getAdminsString(chat_id: bigint) {
    const admins = await getChatAdmins(chat_id);
    let adminsString = "";

    admins.forEach(
        (admin) => (adminsString += `${admin.name}\n${admin.username}\n${admin.id}\n\n`),
    );

    return adminsString;
}

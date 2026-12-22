import type { Api } from "grammy";
import config from "../../config";
import * as dbGroup from "./group";
import { getChatAdmins } from "./getChatAdmins";
import { forgetChat } from "./cache";

export async function botLeaveHandler(api: Api, chat_id: bigint) {
    await api
        .sendMessage(
            config.DADDY,
            `Leave group id: ${chat_id}\n\nAdmins:\n${await getAdminsString(api, chat_id)}`,
        )
        .catch(() => {});

    dbGroup.remove(chat_id);
    forgetChat(chat_id);
}

async function getAdminsString(api: Api, chat_id: bigint) {
    const admins = await getChatAdmins(api, chat_id);
    let adminsString = "";

    admins.forEach(
        (admin) => (adminsString += `${admin.name}\n${admin.username}\n${admin.id}\n\n`),
    );

    return adminsString;
}

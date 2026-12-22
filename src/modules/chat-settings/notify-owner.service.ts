import type { Api } from "grammy";
import { getChatAdmins, getChatOwner } from "../chats";
import { UNNAMED_ADMIN } from "./chat-settings.texts";

/** Tells the chat owner, unless they did it themselves, what an admin has done. */
export async function notifyOwner(
    api: Api,
    chat_id: bigint,
    admin_id: number,
    write: (admin_name: string) => string | Promise<string>,
) {
    const owner = await getChatOwner(api, chat_id);
    const owner_id = Number(owner?.id ?? 0);
    if (owner_id === 0 || owner_id === admin_id) return;

    const admin_name = (await getChatAdmins(api, chat_id)).get(admin_id)?.name ?? UNNAMED_ADMIN;

    api.sendMessage(owner_id, await write(admin_name), {
        disable_notification: true,
        link_preview_options: { is_disabled: true },
        parse_mode: "HTML",
    }).catch(() => {});
}

import type { AdminInputWithPerm, IChatAdmins } from "../types/db";
import type { ChatMemberUpdated } from "@grammyjs/types";
import type { Api } from "grammy";
import { formatAdmin } from "../helpers/formatAdmins";
import * as dbAdmin from "../db/admin";
import { formatChatWithUniqueSettings, getChatAdmins } from "../helpers/chatSettings";
import CACHE from "../core/cache";
import config from "../config";

export async function adminUpdateHandler(api: Api, chatMember: ChatMemberUpdated): Promise<void> {
    if (
        !["administrator", "creator"].includes(chatMember.new_chat_member.status) &&
        !["administrator", "creator"].includes(chatMember.old_chat_member.status)
    )
        return;
    if (chatMember.new_chat_member.user.is_bot) return;

    let admins = await getChatAdmins(api, BigInt(chatMember.chat.id));
    const known = CACHE.chat.admins.has(BigInt(chatMember.chat.id));
    // Another update of this chat may have changed the list during the wait. No await between this read and the write.
    if (known) admins = CACHE.chat.admins.get(BigInt(chatMember.chat.id));
    // A promotion must not leave one person cached as the whole list. A demotion still has to reach the database.
    if (
        !known &&
        !admins.size &&
        ["administrator", "creator"].includes(chatMember.new_chat_member.status)
    )
        return;
    try {
        await updateAdmins(api, admins, BigInt(chatMember.chat.id), chatMember);
    } finally {
        // A list that came from the database must not be kept as if Telegram had given it.
        if (!known) CACHE.chat.admins.del(BigInt(chatMember.chat.id));
    }
}

/** Applies the change to the cached list and the database. The given list stays as it is. */
export async function updateAdmins(
    api: Api,
    current: IChatAdmins,
    chat_id: bigint,
    chatMember: ChatMemberUpdated,
): Promise<IChatAdmins> {
    const newAdmin = chatMember.new_chat_member;
    const oldAdmin = chatMember.old_chat_member;

    // Do nothing if creator leave
    if (oldAdmin.status === "creator" && newAdmin.status === "left") {
        return current;
    }

    // Reset admin chats
    CACHE.admin.chats.del(newAdmin.user.id);

    // Bots are left out of the admin list everywhere else, so a promoted one is not added or stored.
    if (newAdmin.status === "administrator" && newAdmin.user.is_bot) {
        CACHE.chat.admins.set(chat_id, current);
        return current;
    }

    const admins = new Map(current);

    // Upsert the creator or an administrator if they join / are updated
    if (newAdmin.status === "creator" || newAdmin.status === "administrator") {
        await upsertAdmin(api, formatAdmin(newAdmin), admins, chat_id);
        return admins;
    }

    // Remove permissions if no longer admin
    await removeAdmin(oldAdmin.user.id, admins, chat_id);

    return admins;
}

async function upsertAdmin(
    api: Api,
    new_admin: AdminInputWithPerm,
    admins: Map<number, AdminInputWithPerm>,
    chat_id: bigint,
) {
    // Deleted first, so that an updated admin moves to the end of the list.
    admins.delete(Number(new_admin.id));
    admins.set(Number(new_admin.id), new_admin);
    CACHE.chat.admins.set(chat_id, admins);
    const group = await formatChatWithUniqueSettings(api, await api.getChat(Number(chat_id)));
    await dbAdmin.upsertAdminWithGroup(new_admin, group);
}

// The database is cleared even if the list lacks the admin: a list loaded after the demotion never has them.
async function removeAdmin(
    admin_id: number,
    admins: Map<number, AdminInputWithPerm>,
    chat_id: bigint,
) {
    if (admins.delete(admin_id)) CACHE.chat.admins.set(chat_id, admins);
    await dbAdmin.remove(BigInt(admin_id), chat_id);
}

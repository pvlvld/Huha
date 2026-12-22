import type { AdminInput, AdminInputWithPerm } from "../types/db";
import type { ChatMemberUpdated } from "@grammyjs/types";
import { getChatAdmins } from "../helpers/getChatAdmins";
import { formatAdmin } from "../helpers/formatAdmins";
import * as dbAdmin from "../db/admin";
import { formatChatWithUniqueSettings } from "../helpers/chatSettings";
import { bot } from "../bot";
import CACHE from "../utils/cache";
import cfg from "../cfg";

export async function adminUpdateHandler(chatMember: ChatMemberUpdated): Promise<void> {
    if (
        !["administrator", "creator"].includes(chatMember.new_chat_member.status) &&
        !["administrator", "creator"].includes(chatMember.old_chat_member.status)
    )
        return;
    if (chatMember.new_chat_member.user.is_bot) return;

    let admins = await getChatAdmins(BigInt(chatMember.chat.id));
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
        await updateAdmins(admins, BigInt(chatMember.chat.id), chatMember);
    } finally {
        // A list that came from the database must not be kept as if Telegram had given it.
        if (!known) CACHE.chat.admins.del(BigInt(chatMember.chat.id));
    }
}

export async function updateAdmins(
    admins: Set<AdminInputWithPerm>,
    chat_id: bigint,
    chatMember: ChatMemberUpdated,
): Promise<Set<AdminInput>> {
    const newAdmin = chatMember.new_chat_member;
    const oldAdmin = chatMember.old_chat_member;

    // Do nothing if creator leave
    if (oldAdmin.status === "creator" && newAdmin.status === "left") {
        return admins;
    }

    // Reset admin chats
    CACHE.admin.chats.del(BigInt(newAdmin.user.id));

    // Bots are left out of the admin list everywhere else, so a promoted one is not added or stored.
    if (newAdmin.status === "administrator" && newAdmin.user.is_bot) {
        CACHE.chat.admins.set(chat_id, admins);
        return admins;
    }

    // Upsert creator if they join / updated
    if (newAdmin.status === "creator") {
        const adminInput = formatAdmin(newAdmin);
        await upsertAdmin(adminInput, admins, chat_id);

        return admins;
    }

    if (newAdmin.status === "administrator") {
        const adminInput = formatAdmin(newAdmin);
        // Add new permissions
        await upsertAdmin(adminInput, admins, chat_id);

        return admins;
    }

    // Remove permissions if no longer admin
    await removeAdmin(BigInt(oldAdmin.user.id), admins, chat_id);

    return admins;
}

async function upsertAdmin(
    new_admin: AdminInputWithPerm,
    admins: Set<AdminInputWithPerm>,
    chat_id: bigint,
) {
    const old_admin = findAdminInSet(new_admin.id, admins);
    if (old_admin) {
        admins.delete(old_admin);
        CACHE.chat.admins.set(chat_id, admins);
    }

    admins.add(new_admin);
    CACHE.chat.admins.set(chat_id, admins);
    const group = await formatChatWithUniqueSettings(await bot.api.getChat(Number(chat_id)));
    await dbAdmin.upsertAdminWithGroup(new_admin, group);
}

// The database is cleared even if the list lacks the admin: a list loaded after the demotion never has them.
async function removeAdmin(admin_id: bigint, admins: Set<AdminInputWithPerm>, chat_id: bigint) {
    const old_admin = findAdminInSet(admin_id, admins);
    if (old_admin) {
        admins.delete(old_admin);
        CACHE.chat.admins.set(chat_id, admins);
    }
    await dbAdmin.remove(admin_id, chat_id);
}

function findAdminInSet(admin_id: bigint, admins: Set<AdminInputWithPerm>) {
    for (const admin of admins) {
        if (admin.id === admin_id) {
            return admin;
        }
    }
    return undefined;
}

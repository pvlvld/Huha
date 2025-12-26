import type { Context } from "grammy";
import * as DB from "../db/admin";
import { Group } from "@prisma/client";
import { menu_settings } from "../UI/menus/bot/settings";
import CACHE from "../utils/cache";
import { bot } from "../bot";

export async function privateChatHandler(ctx: Context) {
    ctx.reply("🇺🇦 Налаштування чатів.", { reply_markup: menu_settings });
}

type AdminGroups = {
    [id: number]: string;
};

export async function getAdminGroups(admin_id: bigint) {
    let groups: AdminGroups = {};

    groups = CACHE.admin.chats.get(admin_id);
    if (Object.keys(groups).length > 0) return groups;

    const db_groups = await DB.getAdminGroups(admin_id);
    if (!db_groups.length) {
        return groups;
    }

    groups = convertGroupsToAdminGroups(db_groups);

    const verified_groups: AdminGroups = {};
    const promises = Object.keys(groups).map(async (group_id_str) => {
        const group_id = Number(group_id_str);
        const is_admin = await verifyIsGroupAdmin(Number(admin_id), group_id);
        if (is_admin) {
            verified_groups[group_id] = groups[group_id];
        } else {
            // remove non-admin groups from the database
            await DB.remove(admin_id, BigInt(group_id));
        }
    });
    await Promise.all(promises);

    CACHE.admin.chats.set(admin_id, verified_groups);
    return verified_groups;
}

async function verifyIsGroupAdmin(admin_id: number, group_id: number) {
    const admin = await bot.api.getChatMember(group_id, admin_id).catch(() => {});
    if (!admin) return false;
    return ["administrator", "creator"].includes(admin.status);
}

export async function isGroupAdmin(user_id: bigint, group_id: bigint): Promise<boolean> {
    const groups = await getAdminGroups(user_id);

    if (!Object.keys(groups).length) return false;

    return groups[Number(group_id)] !== undefined;
}

function convertGroupsToAdminGroups(groups_arr: Group[]): AdminGroups {
    let groups: AdminGroups = {};

    for (let i = 0; i < groups_arr.length; i++) {
        if (String(groups_arr[i].id).startsWith("-100")) {
            groups[Number(groups_arr[i].id)] = groups_arr[i].name;
        }
    }

    return groups;
}

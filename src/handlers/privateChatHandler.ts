import type { Context } from "grammy";
import * as DB from "../db/admin";
import { DADDY } from "../consts/const";
import { menu_settings } from "../UI/menus/bot/settings";
import CACHE from "../utils/cache";
import { bot } from "../bot";

export const NOT_ADMIN_ANYMORE = "Схоже, що ти вже не адмін в цій групі :(";
export const NO_SETTINGS_RIGHTS =
    "Налаштування доступні лише власнику чату та адмінам, які мають права видаляти повідомлення та обмежувати учасників.";

type StoredGroups = Awaited<ReturnType<typeof DB.getAdminGroups>>;

// The bot owner may configure every chat they are an admin of, whatever their rights are.
const mayConfigure = (admin_id: bigint, { status, has_moder_perm }: StoredGroups[number]) =>
    admin_id === BigInt(DADDY) || status === "creator" || has_moder_perm;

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

    const db_groups = (await DB.getAdminGroups(admin_id)).filter((group) =>
        mayConfigure(admin_id, group),
    );
    if (!db_groups.length) {
        return groups;
    }

    groups = convertGroupsToAdminGroups(db_groups);

    return groups;
}

/** Chats left out of the list because the user is an admin there without the needed rights. */
export async function hasGroupsWithoutRights(admin_id: bigint): Promise<boolean> {
    return (await DB.getAdminGroups(admin_id)).some((group) => !mayConfigure(admin_id, group));
}

/** Asks Telegram. Returns why the user may not open the settings of the chat, or nothing if they may. */
export async function verifyGroupAdmin(
    admin_id: number,
    group_id: number,
): Promise<string | undefined> {
    const admin = await bot.api.getChatMember(group_id, admin_id).catch(() => {});
    if (!admin) return NOT_ADMIN_ANYMORE;
    const isAdmin = ["administrator", "creator"].includes(admin.status);

    if (!isAdmin) {
        await DB.remove(BigInt(admin_id), BigInt(group_id)).catch(() => {});
        const cached = CACHE.admin.chats.get(BigInt(admin_id));
        if (cached && cached[group_id]) {
            delete cached[group_id];
            CACHE.admin.chats.set(BigInt(admin_id), cached);
        }
        return NOT_ADMIN_ANYMORE;
    }

    if (
        admin.status === "administrator" &&
        !(admin.can_delete_messages && admin.can_restrict_members)
    ) {
        if (admin_id === Number(DADDY)) return;
        await DB.setModerPerm(BigInt(admin_id), BigInt(group_id), false);
        CACHE.admin.chats.del(BigInt(admin_id));
        return NO_SETTINGS_RIGHTS;
    }
}

/** The same question answered from the database, for menus and questions that are already open. */
export async function settingsRefusal(
    user_id: bigint,
    group_id: bigint,
): Promise<string | undefined> {
    if (await isGroupAdmin(user_id, group_id)) return;

    const admins = await DB.getManyWithPerm(group_id);
    return admins.some((admin) => admin.id === user_id) ? NO_SETTINGS_RIGHTS : NOT_ADMIN_ANYMORE;
}

/** For conversations: tells the user why their answer is not saved. */
export async function refuseSettings(ctx: Context, group_id: bigint): Promise<boolean> {
    const refusal = await settingsRefusal(BigInt(ctx.chat!.id), group_id);
    if (refusal) await ctx.reply(refusal).catch(() => {});
    return refusal !== undefined;
}

export async function isGroupAdmin(user_id: bigint, group_id: bigint): Promise<boolean> {
    const groups = await getAdminGroups(user_id);

    if (!Object.keys(groups).length) return false;

    return groups[Number(group_id)] !== undefined;
}

function convertGroupsToAdminGroups(groups_arr: StoredGroups): AdminGroups {
    let groups: AdminGroups = {};

    for (let i = 0; i < groups_arr.length; i++) {
        if (String(groups_arr[i].id).startsWith("-100")) {
            groups[Number(groups_arr[i].id)] = groups_arr[i].name;
        }
    }

    return groups;
}

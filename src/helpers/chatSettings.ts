import type { GroupInput, GroupInputWithoutSettings } from "../types/db";
import type { Chat, ChatFullInfo } from "@grammyjs/types";
import { DEFAULT_CHAT_SETTINGS } from "../consts/defaultChatSettings";
import { getChatAdmins } from "./getChatAdmins";
import { bot } from "../bot";
import * as group from "../db/group";
import * as Settings from "../types/settings";
import getChatMemberCount from "./getChatMemberCount";
import CACHE from "../utils/cache";
import { getChatOwner } from "./getChatOwner";
import Escape from "../utils/escape";

const queues = new Map<bigint, Promise<unknown>>();

/** Updates run concurrently, so changes and saves of one chat take turns: none reads or writes over another. */
function inTurn<T>(chat_id: bigint, job: () => Promise<T>): Promise<T> {
    const result = (queues.get(chat_id) ?? Promise.resolve()).then(job);
    const done: Promise<void> = result
        .catch(() => {})
        .then(() => {
            if (queues.get(chat_id) === done) queues.delete(chat_id);
        });
    queues.set(chat_id, done);
    return result;
}

// `defaultsIfDbFails` is for moderation, which has to go on without the database. Whoever saves settings must
// leave it off, or the defaults would replace the saved ones.
export async function getChatSettings(
    chat_id: bigint,
    defaultsIfDbFails = false,
): Promise<Settings.ChatSettings> {
    // Deep copy: callers push to reply_msg.
    const DEFAULT_CHAT_SETTINGS_COPY = structuredClone(
        DEFAULT_CHAT_SETTINGS as Settings.ChatSettings,
    );

    let settings: Partial<Settings.ChatSettings> | undefined | "default";

    //Cache
    settings = CACHE.chat.settings.get(chat_id);
    if (settings === "default") return DEFAULT_CHAT_SETTINGS_COPY;
    if (settings) {
        return Object.assign(DEFAULT_CHAT_SETTINGS_COPY, settings);
    }

    //BD
    let row;
    try {
        row = await group.get(chat_id);
    } catch (e) {
        if (!defaultsIfDbFails) throw e;
        console.error(e);
        return DEFAULT_CHAT_SETTINGS_COPY;
    }

    // A change made while the database was being read is newer than what was read.
    if (CACHE.chat.settings.get(chat_id)) return getChatSettings(chat_id);

    // Only a missing row makes a chat new: whatever an existing one holds must not be overwritten here.
    if (row) {
        settings = jsonParseSettings(row.settings);
        CACHE.chat.settings.set(chat_id, settings);
        return Object.assign(DEFAULT_CHAT_SETTINGS_COPY, settings);
    }

    CACHE.chat.settings.set(chat_id, "default");
    try {
        const chat = await formatChat(await bot.api.getChat(Number(chat_id)));
        // Not awaited: this may run inside a turn of the same chat. Saves what the chat has by then.
        inTurn(chat_id, () => {
            const current = CACHE.chat.settings.get(chat_id);
            return dbUpsertGroup(chat, typeof current === "object" ? current : {});
        }).catch((e) => console.error(e));
    } catch (e) {
        console.error(e);
        // Forgotten in a minute, so that the chat is registered later without a request for every message.
        if (CACHE.chat.settings.get(chat_id) === "default")
            CACHE.chat.settings.set(chat_id, "default", 60);
    }
    return DEFAULT_CHAT_SETTINGS_COPY;
}

export async function getChatSettingsParam(
    chat_id: bigint,
    param: Settings.ChatSettingsKeys,
): Promise<string | boolean | number | string[]> {
    return (await getChatSettings(chat_id))[param];
}

export function setChatSettings(
    chat: GroupInputWithoutSettings,
    settings: Partial<Settings.ChatSettings>,
    admin_id?: bigint,
) {
    return inTurn(chat.id, () => saveChatSettings(chat, settings, admin_id));
}

async function saveChatSettings(
    chat: GroupInputWithoutSettings,
    settings: Partial<Settings.ChatSettings>,
    admin_id?: bigint,
) {
    const nonDefaultSettings = removeDefaultChatSettingsKeys(settings);
    // Must be read before the cache gets the new settings.
    const oldSesstings = await getChatSettings(chat.id);
    let changes: any[] = [];

    for (const key in settings) {
        // Compared as JSON because of the reply_msg list.
        //@ts-expect-error
        if (JSON.stringify(settings[key]) !== JSON.stringify(oldSesstings[key])) {
            //@ts-expect-error
            changes = [key, settings[key]];
            break;
        }
    }

    CACHE.chat.settings.set(chat.id, nonDefaultSettings);
    // Awaited, so that the writes of one chat reach the database in order.
    await dbUpsertGroup(chat, nonDefaultSettings).catch((e) => console.error(e));

    if (!admin_id || !changes.length) {
        return;
    }

    const owner = await getChatOwner(chat.id);
    if (owner !== undefined && owner.id !== admin_id) {
        let admin_name = "Адмін";
        for (let admin of (await getChatAdmins(chat.id)).values()) {
            if (admin.id === admin_id) {
                admin_name = admin.name;
                break;
            }
        }

        bot.api
            .sendMessage(
                Number(owner.id),
                `
<a href="tg://user?id=${Number(admin_id)}">${Escape.html(admin_name)}</a> змінив налаштування чату ${Escape.html(chat.name)}
${changes[0]}: ${Escape.html(String(changes[1]))}
`,
                {
                    disable_notification: true,
                    link_preview_options: { is_disabled: true },
                    parse_mode: "HTML",
                },
            )
            .catch((e) => {});
    }
}

async function dbUpsertGroup(
    chat: GroupInputWithoutSettings,
    settings: Partial<Settings.ChatSettings>,
): Promise<GroupInput | null> {
    // If the lookup fails, upsert: that writes the same settings whether or not the row exists.
    const existingGroup = await group.get(chat.id).catch((e) => console.error(e));

    // Update the existing group
    if (existingGroup) {
        return await group.update({
            id: chat.id,
            name: chat.name,
            username: chat.username,
            member_count: await getChatMemberCount(chat.id),
            settings: JSON.stringify(settings),
        });

        // Create a new group
    } else {
        return await group.upsertGroupWithAdminsMany(
            { ...chat, settings: JSON.stringify(settings) },
            await getChatAdmins(chat.id),
        );
    }
}

/**
 * A change that depends on the current settings has to be a function: it runs in the chat's turn. It must not edit
 * them in place, and returns nothing to save nothing. Resolves to whether there was something to save.
 */
export async function updateChatSettingsParam(
    chat_id: bigint,
    new_param:
        | Partial<Settings.ChatSettings>
        | ((current: Settings.ChatSettings) => Partial<Settings.ChatSettings> | undefined),
    admin_id?: bigint,
): Promise<boolean> {
    const chat = await formatChat(await bot.api.getChat(Number(chat_id)));

    return inTurn(chat.id, async () => {
        const settings = await getChatSettings(chat_id);
        const change = typeof new_param === "function" ? new_param(settings) : new_param;
        if (!change) return false;
        await saveChatSettings(chat, Object.assign(settings, change), admin_id);
        return true;
    });
}

export async function toggleSetting(
    chat_id: bigint,
    param: Settings.ChatSettingsOnlyBooleanKeys,
    admin_id?: bigint,
): Promise<boolean> {
    const chat = await formatChat(await bot.api.getChat(Number(chat_id)));

    return inTurn(chat.id, async () => {
        const settings = await getChatSettings(chat_id);
        settings[param] = !settings[param];
        await saveChatSettings(chat, settings, admin_id);
        return settings[param];
    });
}

/** Keeps the known settings of the right type, so that one bad key does not cost the chat all the others. */
function jsonParseSettings(json_string: string | null): Partial<Settings.ChatSettings> {
    const settings: Record<string, unknown> = {};
    try {
        for (const [key, value] of Object.entries(JSON.parse(json_string ?? "{}") ?? {})) {
            if (!Object.hasOwn(DEFAULT_CHAT_SETTINGS, key)) continue;

            const expected = DEFAULT_CHAT_SETTINGS[key as Settings.ChatSettingsKeys];
            if (
                typeof value === typeof expected &&
                Array.isArray(value) === Array.isArray(expected)
            ) {
                settings[key] = value;
            }
        }
    } catch (e) {
        console.error(e);
    }
    return settings;
}

export async function formatChat(chat: ChatFullInfo | Chat): Promise<GroupInputWithoutSettings> {
    return {
        id: BigInt(chat.id),
        name: `${"title" in chat ? chat.title : "-"}`,
        username: `${"username" in chat ? chat.username : "-"}`,
        member_count: await getChatMemberCount(chat.id),
    };
}

export async function formatChatWithUniqueSettings(chat: ChatFullInfo | Chat): Promise<GroupInput> {
    return {
        id: BigInt(chat.id),
        name: `${"title" in chat ? chat.title : "-"}`,
        username: `${"username" in chat ? chat.username : "-"}`,
        settings: JSON.stringify(
            removeDefaultChatSettingsKeys(await getChatSettings(BigInt(chat.id), true)),
        ),
        member_count: await getChatMemberCount(chat.id),
    };
}

function removeDefaultChatSettingsKeys(
    settings: Partial<Settings.ChatSettings>,
): Partial<Settings.ChatSettings> {
    const nonDefaultSettings: Partial<Settings.ChatSettings> = {};

    for (const [key, value] of Object.entries(settings)) {
        const defaultValue = DEFAULT_CHAT_SETTINGS[key as keyof Settings.ChatSettings];

        if (value !== defaultValue || (Array.isArray(value) && Array.isArray(defaultValue))) {
            //@ts-expect-error
            nonDefaultSettings[key as keyof Settings.ChatSettings] = value;
        }
    }

    return nonDefaultSettings;
}

export function isBooleanKey(
    param: Settings.ChatSettingsKeys,
): param is Settings.ChatSettingsOnlyBooleanKeys {
    return param in DEFAULT_CHAT_SETTINGS && typeof DEFAULT_CHAT_SETTINGS[param] === "boolean";
}

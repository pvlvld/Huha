import type { GroupInput, GroupInputWithoutSettings } from "../chats/db.types";
import type { Chat, ChatFullInfo } from "@grammyjs/types";
import type { Api } from "grammy";
import { DEFAULT_CHAT_SETTINGS } from "./defaultChatSettings";
import { createChatAdmins } from "../chats/getChatAdmins";
import * as group from "../chats/group";
import * as Settings from "./settings.types";
import type { Writeable } from "../../core/util.types";
import getChatMemberCount from "../chats/getChatMemberCount";
import CACHE from "../../core/cache";
import { logger } from "../../core/logger";
import Escape from "../../core/escape";

/** Admin lists live here because they and the chat settings need each other. */
export const { getChatAdmins, getChatOwner } = createChatAdmins(async (api, chat_id) =>
    formatChatWithUniqueSettings(api, await api.getChat(Number(chat_id))),
);

/** What a chat without settings of its own has. Also marks, in the cache, a chat that is not in the database. */
const DEFAULTS = DEFAULT_CHAT_SETTINGS as Settings.ChatSettings;

/** The full settings as one frozen object, shared by everybody who asks. */
function resolveSettings(own: Partial<Settings.ChatSettings>): Settings.ChatSettings {
    if (own.reply_msg) Object.freeze(own.reply_msg);
    return Object.freeze({ ...DEFAULTS, ...own });
}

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
    api: Api,
    chat_id: bigint,
    defaultsIfDbFails = false,
): Promise<Settings.ChatSettings> {
    //Cache
    const cached = CACHE.chat.settings.get(chat_id);
    if (cached) return cached;

    //BD
    let row;
    try {
        row = await group.get(chat_id);
    } catch (e) {
        if (!defaultsIfDbFails) throw e;
        logger.error(e);
        return DEFAULTS;
    }

    // A change made while the database was being read is newer than what was read.
    if (CACHE.chat.settings.get(chat_id)) return getChatSettings(api, chat_id);

    // Only a missing row makes a chat new: whatever an existing one holds must not be overwritten here.
    if (row) {
        const settings = resolveSettings(jsonParseSettings(row.settings));
        CACHE.chat.settings.set(chat_id, settings);
        return settings;
    }

    CACHE.chat.settings.set(chat_id, DEFAULTS);
    try {
        const chat = await formatChat(api, await api.getChat(Number(chat_id)));
        // Not awaited: this may run inside a turn of the same chat. Saves what the chat has by then.
        inTurn(chat_id, () => {
            const current = CACHE.chat.settings.get(chat_id) ?? DEFAULTS;
            const own = removeDefaultChatSettingsKeys(current);
            // The default list is not a choice of this chat.
            if (own.reply_msg === DEFAULTS.reply_msg) delete own.reply_msg;
            return dbUpsertGroup(api, chat, own);
        }).catch((e) => logger.error(e));
    } catch (e) {
        logger.error(e);
        // Forgotten in a minute, so that the chat is registered later without a request for every message.
        if (CACHE.chat.settings.get(chat_id) === DEFAULTS)
            CACHE.chat.settings.set(chat_id, DEFAULTS, 60);
    }
    return DEFAULTS;
}

export async function getChatSettingsParam<K extends Settings.ChatSettingsKeys>(
    api: Api,
    chat_id: bigint,
    param: K,
): Promise<Settings.ChatSettings[K]> {
    return (await getChatSettings(api, chat_id))[param];
}

export function setChatSettings(
    api: Api,
    chat: GroupInputWithoutSettings,
    settings: Partial<Settings.ChatSettings>,
    admin_id?: bigint,
) {
    return inTurn(chat.id, () => saveChatSettings(api, chat, settings, admin_id));
}

async function saveChatSettings(
    api: Api,
    chat: GroupInputWithoutSettings,
    settings: Partial<Settings.ChatSettings>,
    admin_id?: bigint,
) {
    const nonDefaultSettings = removeDefaultChatSettingsKeys(settings);
    // Must be read before the cache gets the new settings.
    const oldSesstings = await getChatSettings(api, chat.id);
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

    CACHE.chat.settings.set(chat.id, resolveSettings(nonDefaultSettings));
    // Awaited, so that the writes of one chat reach the database in order.
    await dbUpsertGroup(api, chat, nonDefaultSettings).catch((e) => logger.error(e));

    if (!admin_id || !changes.length) {
        return;
    }

    const owner = await getChatOwner(api, chat.id);
    if (owner !== undefined && owner.id !== admin_id) {
        let admin_name = "Адмін";
        admin_name = (await getChatAdmins(api, chat.id)).get(Number(admin_id))?.name ?? admin_name;

        api.sendMessage(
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
        ).catch((e) => {});
    }
}

async function dbUpsertGroup(
    api: Api,
    chat: GroupInputWithoutSettings,
    settings: Partial<Settings.ChatSettings>,
): Promise<GroupInput | null> {
    // If the lookup fails, upsert: that writes the same settings whether or not the row exists.
    const existingGroup = await group.get(chat.id).catch((e) => logger.error(e));

    // Update the existing group
    if (existingGroup) {
        return await group.update({
            id: chat.id,
            name: chat.name,
            username: chat.username,
            member_count: await getChatMemberCount(api, chat.id),
            settings: JSON.stringify(settings),
        });

        // Create a new group
    } else {
        return await group.upsertGroupWithAdminsMany(
            { ...chat, settings: JSON.stringify(settings) },
            (await getChatAdmins(api, chat.id)).values(),
        );
    }
}

/**
 * A change that depends on the current settings has to be a function: it runs in the chat's turn. It must not edit
 * them in place, and returns nothing to save nothing. Resolves to whether there was something to save.
 */
export async function updateChatSettingsParam(
    api: Api,
    chat_id: bigint,
    new_param:
        | Partial<Settings.ChatSettings>
        | ((current: Settings.ChatSettings) => Partial<Settings.ChatSettings> | undefined),
    admin_id?: bigint,
): Promise<boolean> {
    const chat = await formatChat(api, await api.getChat(Number(chat_id)));

    return inTurn(chat.id, async () => {
        const settings = await getChatSettings(api, chat_id);
        const change = typeof new_param === "function" ? new_param(settings) : new_param;
        if (!change) return false;
        await saveChatSettings(api, chat, { ...settings, ...change }, admin_id);
        return true;
    });
}

export async function toggleSetting(
    api: Api,
    chat_id: bigint,
    param: Settings.ChatSettingsOnlyBooleanKeys,
    admin_id?: bigint,
): Promise<boolean> {
    const chat = await formatChat(api, await api.getChat(Number(chat_id)));

    return inTurn(chat.id, async () => {
        const settings = await getChatSettings(api, chat_id);
        const status = !settings[param];
        await saveChatSettings(api, chat, { ...settings, [param]: status }, admin_id);
        return status;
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
        logger.error(e);
    }
    return settings;
}

export async function formatChat(
    api: Api,
    chat: ChatFullInfo | Chat,
): Promise<GroupInputWithoutSettings> {
    return {
        id: BigInt(chat.id),
        name: `${"title" in chat ? chat.title : "-"}`,
        username: `${"username" in chat ? chat.username : "-"}`,
        member_count: await getChatMemberCount(api, chat.id),
    };
}

export async function formatChatWithUniqueSettings(
    api: Api,
    chat: ChatFullInfo | Chat,
): Promise<GroupInput> {
    return {
        id: BigInt(chat.id),
        name: `${"title" in chat ? chat.title : "-"}`,
        username: `${"username" in chat ? chat.username : "-"}`,
        settings: JSON.stringify(
            removeDefaultChatSettingsKeys(await getChatSettings(api, BigInt(chat.id), true)),
        ),
        member_count: await getChatMemberCount(api, chat.id),
    };
}

function removeDefaultChatSettingsKeys(
    settings: Partial<Settings.ChatSettings>,
): Partial<Writeable<Settings.ChatSettings>> {
    const nonDefaultSettings: Partial<Writeable<Settings.ChatSettings>> = {};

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

import type { Chat, ChatFullInfo } from "@grammyjs/types";
import type { Api } from "grammy";
import { shareRunning } from "../../core/cache";
import { logger } from "../../core/logger";
import {
    dbGroup,
    type IGroupInput,
    type IGroupInputWithoutSettings,
    getChatMemberCount,
} from "../chats";
import { settingsCache } from "./cache";
import { parseSettings, saveGroup, withoutDefaults } from "./chat-settings.repository";
import { DEFAULT_CHAT_SETTINGS } from "./chat-settings.defaults";
import redis from "../../infra/redis";
import { getSlowModeRestrictionKeyBase } from "./slow-mode-keys";
import { notifyOwner } from "./notify-owner.service";
import { ownerNotice } from "./chat-settings.texts";
import type { BooleanSettingKey, ChatSettings } from "./chat-settings.types";

/** What a chat without settings of its own has. Also marks, in the cache, a chat that is not in the database. */
const DEFAULTS = DEFAULT_CHAT_SETTINGS as ChatSettings;

/** The full settings as one frozen object, shared by everybody who asks. */
function resolveSettings(own: Partial<ChatSettings>): ChatSettings {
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

// Messages that arrive together share one read.
const sharedRead = shareRunning<bigint, Awaited<ReturnType<typeof dbGroup.get>>>();

// `defaultsIfDbFails` is for moderation, which has to go on without the database. Whoever saves settings must
// leave it off, or the defaults would replace the saved ones.
export async function getChatSettings(
    api: Api,
    chat_id: bigint,
    defaultsIfDbFails = false,
): Promise<ChatSettings> {
    const cached = settingsCache.get(chat_id);
    if (cached) return cached;

    let row;
    try {
        row = await sharedRead(chat_id, () => dbGroup.get(chat_id));
    } catch (e) {
        if (!defaultsIfDbFails) throw e;
        logger.error(e);
        return DEFAULTS;
    }

    // A change made while the database was being read is newer than what was read.
    if (settingsCache.get(chat_id)) return getChatSettings(api, chat_id);

    // Only a missing row makes a chat new: whatever an existing one holds must not be overwritten here.
    if (row) {
        const settings = resolveSettings(parseSettings(row.settings));
        settingsCache.set(chat_id, settings);
        return settings;
    }

    settingsCache.set(chat_id, DEFAULTS);
    try {
        const chat = await formatChat(api, await api.getChat(Number(chat_id)));
        // Not awaited: this may run inside a turn of the same chat. Saves what the chat has by then.
        inTurn(chat_id, () => {
            const current = settingsCache.get(chat_id) ?? DEFAULTS;
            const own: { reply_msg?: ChatSettings["reply_msg"] } = withoutDefaults(current);
            // The default list is not a choice of this chat.
            if (own.reply_msg === DEFAULTS.reply_msg) delete own.reply_msg;
            return saveGroup(api, chat, own);
        }).catch((e) => logger.error(e));
    } catch (e) {
        logger.error(e);
        // Forgotten in a minute, so that the chat is registered later without a request for every message.
        if (settingsCache.get(chat_id) === DEFAULTS) settingsCache.set(chat_id, DEFAULTS, 60);
    }
    return DEFAULTS;
}

export async function getChatSettingsParam<K extends keyof ChatSettings>(
    api: Api,
    chat_id: bigint,
    param: K,
): Promise<ChatSettings[K]> {
    return (await getChatSettings(api, chat_id))[param];
}

export function setChatSettings(
    api: Api,
    chat: IGroupInputWithoutSettings,
    settings: Partial<ChatSettings>,
    admin_id?: bigint,
) {
    return inTurn(chat.id, () => saveChatSettings(api, chat, settings, admin_id));
}

async function saveChatSettings(
    api: Api,
    chat: IGroupInputWithoutSettings,
    settings: Partial<ChatSettings>,
    admin_id?: bigint,
) {
    const own = withoutDefaults(settings);
    // Must be read before the cache gets the new settings.
    const old = await getChatSettings(api, chat.id);
    // Compared as JSON because of the reply_msg list.
    const changed = (Object.keys(settings) as (keyof ChatSettings)[]).find(
        (key) => JSON.stringify(settings[key]) !== JSON.stringify(old[key]),
    );

    settingsCache.set(chat.id, resolveSettings(own));
    // Awaited, so that the writes of one chat reach the database in order.
    await saveGroup(api, chat, own).catch((e) => logger.error(e));

    if (!admin_id || !changed) return;

    await notifyOwner(api, chat.id, Number(admin_id), (admin_name) =>
        ownerNotice.changed(Number(admin_id), admin_name, chat.name, changed, settings[changed]),
    );
}

/**
 * A change that depends on the current settings has to be a function: it runs in the chat's turn. It must not edit
 * them in place, and returns nothing to save nothing. Resolves to whether there was something to save.
 */
export async function updateChatSettingsParam(
    api: Api,
    chat_id: bigint,
    new_param:
        Partial<ChatSettings> | ((current: ChatSettings) => Partial<ChatSettings> | undefined),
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
    param: BooleanSettingKey,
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

export async function formatChat(
    api: Api,
    chat: ChatFullInfo | Chat,
): Promise<IGroupInputWithoutSettings> {
    return {
        id: BigInt(chat.id),
        name: `${"title" in chat ? chat.title : "-"}`,
        username: `${"username" in chat ? chat.username : "-"}`,
        member_count: await getChatMemberCount(api, chat.id),
    };
}

async function formatChatWithUniqueSettings(
    api: Api,
    chat: ChatFullInfo | Chat,
): Promise<IGroupInput> {
    return {
        id: BigInt(chat.id),
        name: `${"title" in chat ? chat.title : "-"}`,
        username: `${"username" in chat ? chat.username : "-"}`,
        settings: JSON.stringify(
            withoutDefaults(await getChatSettings(api, BigInt(chat.id), true)),
        ),
        member_count: await getChatMemberCount(api, chat.id),
    };
}

export function isBooleanKey(param: string): param is BooleanSettingKey {
    return typeof DEFAULT_CHAT_SETTINGS[param as keyof ChatSettings] === "boolean";
}

/** Resolves to false when there was nothing to reset. */
export async function resetChatSettings(api: Api, chat_id: bigint): Promise<boolean> {
    const current = await getChatSettings(api, chat_id);
    if (JSON.stringify(current) === JSON.stringify(DEFAULT_CHAT_SETTINGS)) return false;

    return updateChatSettingsParam(api, chat_id, DEFAULTS);
}

/** Lets everybody in the chat write again at once. */
export function liftSlowModeRestrictions(chat_id: bigint) {
    return redis.deleteKeysByPattern(`${getSlowModeRestrictionKeyBase(Number(chat_id))}*`);
}

/** What chats needs from the settings, which are built on top of it. */
export const chatSettingsForChats = {
    describeChat: async (api: Api, chat_id: bigint) =>
        formatChatWithUniqueSettings(api, await api.getChat(Number(chat_id))),
    forgetChat: (chat_id: number | bigint) => settingsCache.delete(chat_id),
};

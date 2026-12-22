import { beforeEach, describe, expect, jest, test } from "bun:test";
import type { IAdminRecord } from "../../../src/modules/chats/chats.types";
import chatsCache, { clearChatsCache, forgetChat } from "../../../src/modules/chats/cache";
import moderationCache, { clearModerationCache } from "../../../src/modules/moderation/cache";
import { settingsCache } from "../../../src/modules/chat-settings/cache";
// Forgetting a chat clears its settings too: chat-settings connects that when it loads.
import { chatSettingsForChats } from "../../../src/modules/chat-settings/chat-settings.service";
import { connectChatSettings } from "../../../src/modules/chats";
import { DEFAULT_CHAT_SETTINGS } from "../../../src/modules/chat-settings/chat-settings.defaults";
import type { ChatSettings } from "../../../src/modules/chat-settings/chat-settings.types";

connectChatSettings(chatSettingsForChats);

/** The caches of all modules as one, so that they are tested by the same rules. */
const CACHE = {
    chat: {
        ...chatsCache.chat,
        ...moderationCache.chat,
        settings: settingsCache,
        del_chat: forgetChat,
    },
    admin: chatsCache.admin,
    bot: chatsCache.bot,
    clear() {
        clearChatsCache();
        clearModerationCache();
        settingsCache.clear();
    },
};

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const CHAT = -1001234;

const newAdmin = (id: bigint): IAdminRecord => ({
    id,
    name: "Olena",
    username: null,
    status: "administrator",
    has_moder_perm: true,
});

const DEFAULTS = DEFAULT_CHAT_SETTINGS as ChatSettings;
const GIF_OFF: ChatSettings = { ...DEFAULTS, gif: false };
const GIF_ON: ChatSettings = { ...DEFAULTS, gif: true };
const listOf = (...admins: IAdminRecord[]) =>
    new Map(admins.map((admin) => [Number(admin.id), admin]));

beforeEach(() => CACHE.clear());

describe("how long values are kept", () => {
    beforeEach(() => void jest.useFakeTimers());

    test("settings never expire", () => {
        CACHE.chat.settings.set(CHAT, GIF_OFF);

        jest.advanceTimersByTime(30 * 24 * HOUR);

        expect(CACHE.chat.settings.get(CHAT)).toBe(GIF_OFF);
    });

    test.each([
        {
            what: "admins of a chat",
            lifetime: 6 * HOUR,
            set: () => CACHE.chat.admins.set(CHAT, listOf(newAdmin(1n))),
            isKept: () => CACHE.chat.admins.get(CHAT).size > 0,
        },
        {
            what: "linked channel of a chat",
            lifetime: 6 * HOUR,
            set: () => CACHE.chat.linkedChannel.set(CHAT, -1009),
            isKept: () => CACHE.chat.linkedChannel.get(CHAT) === -1009,
        },
        {
            what: "chats of an admin",
            lifetime: 2 * MINUTE,
            set: () => CACHE.admin.chats.set(1, { [CHAT]: "Book club" }),
            isKept: () => Object.keys(CACHE.admin.chats.get(1)).length > 0,
        },
        {
            what: "rights of the bot",
            lifetime: 3 * MINUTE,
            set: () => CACHE.bot.permissions.set(CHAT, { can_delete_messages: true }),
            isKept: () => CACHE.bot.permissions.get(CHAT) !== undefined,
        },
        {
            what: "a pause in sending messages",
            lifetime: 45_000,
            set: () => CACHE.chat.sendMessageLimit.set(CHAT, 45),
            isKept: () => CACHE.chat.sendMessageLimit.get(CHAT),
        },
    ])("$what expire on time", ({ lifetime, set, isKept }) => {
        set();
        jest.advanceTimersByTime(lifetime - 1000);
        expect(isKept()).toBe(true);
        jest.advanceTimersByTime(2000);
        expect(isKept()).toBe(false);
    });
});

test("a chat is found by its id both as a number and as a bigint", () => {
    CACHE.chat.settings.set(CHAT, DEFAULTS);
    CACHE.chat.memberCount.set(BigInt(CHAT), 10, 60);

    expect(CACHE.chat.settings.get(BigInt(CHAT))).toBe(DEFAULTS);
    expect(CACHE.chat.memberCount.get(CHAT)).toBe(10);
});

test("a cached list of admins is shared, and nobody can change the admins in it", () => {
    const admins = listOf(newAdmin(1n));
    CACHE.chat.admins.set(CHAT, admins);

    const read = CACHE.chat.admins.get(CHAT);

    expect(read).toBe(admins);
    expect(() => Object.assign(read.get(1)!, { has_moder_perm: false })).toThrow(TypeError);
    expect(read.get(1)).toEqual(newAdmin(1n));
});

test("an empty list of admins replaces the previous one", () => {
    CACHE.chat.admins.set(CHAT, listOf(newAdmin(1n)));

    CACHE.chat.admins.set(CHAT, listOf());

    expect(CACHE.chat.admins.has(CHAT)).toBe(true);
    expect(CACHE.chat.admins.get(CHAT).size).toBe(0);
});

test("forgetting a chat clears its data and the chat lists of its admins, but not other chats", () => {
    const other = -1005678;
    for (const chat of [CHAT, other]) {
        CACHE.chat.settings.set(chat, GIF_OFF);
        CACHE.chat.linkedChannel.set(chat, -1009);
        CACHE.chat.memberCount.set(chat, 10, 60);
    }
    CACHE.chat.admins.set(CHAT, listOf(newAdmin(1n)));
    CACHE.admin.chats.set(1n, { [CHAT]: "Book club" });
    CACHE.admin.chats.set(2n, { [other]: "Film club" });

    CACHE.chat.del_chat(CHAT);

    expect(CACHE.chat.settings.get(CHAT)).toBeUndefined();
    expect(CACHE.chat.linkedChannel.get(CHAT)).toBeUndefined();
    expect(CACHE.chat.memberCount.get(CHAT)).toBeUndefined();
    expect(CACHE.chat.admins.get(CHAT).size).toBe(0);
    expect(CACHE.admin.chats.get(1n)).toEqual({});
    expect(CACHE.chat.settings.get(other)).toBe(GIF_OFF);
    expect(CACHE.chat.memberCount.get(other)).toBe(10);
    expect(CACHE.admin.chats.get(2n)).toEqual({ [other]: "Film club" });
});

test("a bot in thousands of chats can still write to the cache", () => {
    CACHE.chat.settings.set(CHAT, GIF_OFF);
    for (let user = 1; user < 15_000; user++) CACHE.admin.chats.set(user, {});

    CACHE.chat.settings.set(-1005678, DEFAULTS);
    CACHE.chat.settings.set(CHAT, GIF_ON);

    expect(CACHE.chat.settings.get(-1005678)).toBe(DEFAULTS);
    expect(CACHE.chat.settings.get(CHAT)).toBe(GIF_ON);
});

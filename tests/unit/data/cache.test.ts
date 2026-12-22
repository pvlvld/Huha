import { beforeEach, describe, expect, jest, test } from "bun:test";
import type { AdminInputWithPerm } from "../../../src/types/db";
import CACHE from "../../../src/utils/cache";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const CHAT = -1001234;

const newAdmin = (id: bigint): AdminInputWithPerm => ({
    id,
    name: "Olena",
    username: null,
    status: "administrator",
    has_moder_perm: true,
});

beforeEach(() => CACHE.raw_cache.flushAll());

describe("how long values are kept", () => {
    beforeEach(() => void jest.useFakeTimers());

    test("settings and linked channels never expire", () => {
        CACHE.chat.settings.set(CHAT, { gif: false });
        CACHE.chat.linkedChannel.set(CHAT, -1009);

        jest.advanceTimersByTime(30 * 24 * HOUR);

        expect(CACHE.chat.settings.get(CHAT)).toEqual({ gif: false });
        expect(CACHE.chat.linkedChannel.get(CHAT)).toBe(-1009);
    });

    test.each([
        {
            what: "admins of a chat",
            lifetime: 6 * HOUR,
            set: () => CACHE.chat.admins.set(CHAT, new Set([newAdmin(1n)])),
            isKept: () => CACHE.chat.admins.get(CHAT).size > 0,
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
    CACHE.chat.settings.set(CHAT, "default");
    CACHE.chat.memberCount.set(BigInt(CHAT), 10, 60);

    expect(CACHE.chat.settings.get(BigInt(CHAT))).toBe("default");
    expect(CACHE.chat.memberCount.get(CHAT)).toBe(10);
});

test("changing a cached list of admins does not change the cache", () => {
    const admins = new Set([newAdmin(1n)]);
    CACHE.chat.admins.set(CHAT, admins);

    admins.clear();
    const read = CACHE.chat.admins.get(CHAT);
    read.add(newAdmin(2n));
    [...read][0].has_moder_perm = false;

    expect(CACHE.chat.admins.get(CHAT)).toEqual(new Set([newAdmin(1n)]));
});

test("an empty list of admins is ignored, so the previous list stays", () => {
    CACHE.chat.admins.set(CHAT, new Set([newAdmin(1n)]));

    // BUG?: when the last admin is removed, the bot keeps treating them as an admin until the cache expires.
    expect(CACHE.chat.admins.set(CHAT, new Set())).toBe(false);
    expect(CACHE.chat.admins.get(CHAT).size).toBe(1);
});

test("forgetting a chat clears its data and the chat lists of its admins, but not other chats", () => {
    const other = -1005678;
    for (const chat of [CHAT, other]) {
        CACHE.chat.settings.set(chat, { gif: false });
        CACHE.chat.linkedChannel.set(chat, -1009);
        CACHE.chat.memberCount.set(chat, 10, 60);
    }
    CACHE.chat.admins.set(CHAT, new Set([newAdmin(1n)]));
    CACHE.admin.chats.set(1n, { [CHAT]: "Book club" });
    CACHE.admin.chats.set(2n, { [other]: "Film club" });

    CACHE.chat.del_chat(CHAT);

    expect(CACHE.chat.settings.get(CHAT)).toBeUndefined();
    expect(CACHE.chat.linkedChannel.get(CHAT)).toBeUndefined();
    expect(CACHE.chat.memberCount.get(CHAT)).toBeUndefined();
    expect(CACHE.chat.admins.get(CHAT).size).toBe(0);
    expect(CACHE.admin.chats.get(1n)).toEqual({});
    expect(CACHE.chat.settings.get(other)).toEqual({ gif: false });
    expect(CACHE.chat.memberCount.get(other)).toBe(10);
    expect(CACHE.admin.chats.get(2n)).toEqual({ [other]: "Film club" });
});

test("a full cache throws on every write, even for a chat it already has", () => {
    CACHE.chat.settings.set(CHAT, { gif: false });
    for (let user = 1; user < 15_000; user++) CACHE.admin.chats.set(user, {});

    // BUG?: settings and linked channels never expire, so a bot in thousands of chats gets here in time. Reading
    // settings of a new chat then fails, and with it the handling of every message there.
    expect(() => CACHE.chat.settings.set(-1005678, "default")).toThrow("max keys");
    expect(() => CACHE.chat.settings.set(CHAT, { gif: true })).toThrow("max keys");
    expect(CACHE.chat.settings.get(CHAT)).toEqual({ gif: false });
});

import { describe, expect, test, jest } from "bun:test";
import {
    createGroup,
    createUser,
    sendMessage,
    storedSettings,
    telegram,
    settle,
} from "../../support/bot";
import { breakDatabase, db } from "../../support/fakePrisma";
import { BLOCKED_STICKER_SET, sticker, wasDeleted } from "../updates/content";

describe("settings of the chat a message comes from", () => {
    test("a chat the bot does not know is stored and checked with default settings", async () => {
        const group = await createGroup({
            title: "Book club",
            owner: createUser(),
            memberCount: 42,
        });

        const message = await sendMessage({
            chat: group,
            from: createUser(),
            ...sticker(BLOCKED_STICKER_SET),
        });

        expect(wasDeleted(message)).toBe(true);
        expect(telegram.calls("restrictChatMember")).toHaveLength(1);
        expect(await storedSettings(group)).toBeDefined();
        expect(db.groups.get(BigInt(group.id))).toMatchObject({
            name: "Book club",
            member_count: 42,
        });
    });

    test("every chat is checked with its own settings", async () => {
        const settings = { cas_check: false, media_restrict_type: "off" } as const;
        const strict = await createGroup({
            admins: [createUser()],
            settings: { ...settings, ignore_admins: false },
        });
        const admin = createUser();
        const relaxed = await createGroup({ admins: [admin], settings });
        const other = await createGroup({
            admins: [admin],
            settings: { ...settings, ignore_admins: false },
        });

        const sent = [];
        for (const chat of [strict, relaxed, other]) {
            sent.push(await sendMessage({ chat, from: admin, ...sticker(BLOCKED_STICKER_SET) }));
        }

        expect(sent.map(wasDeleted)).toEqual([true, false, true]);
    });

    test("while the database is down, chats are checked with default settings", async () => {
        const group = await createGroup({
            owner: createUser(),
            settings: { cas_check: false, gif: false, media_restrict_type: "ban" },
        });
        breakDatabase();

        const message = await sendMessage({
            chat: group,
            from: createUser(),
            ...sticker(BLOCKED_STICKER_SET),
        });

        expect(wasDeleted(message)).toBe(true);
        expect(telegram.calls("restrictChatMember")).toHaveLength(1);
        expect(telegram.calls("banChatMember")).toEqual([]);
    });

    test("the first message of a new chat is checked when its info cannot be read, and the chat is stored later", async () => {
        jest.useFakeTimers();
        const group = await createGroup({ owner: createUser() });
        const post = () => ({ chat: group, from: createUser(), ...sticker(BLOCKED_STICKER_SET) });
        telegram.fail("getChat", { code: 400, description: "Bad Request: chat is unavailable" });

        expect(wasDeleted(await sendMessage(post()))).toBe(true);
        jest.advanceTimersByTime(61_000);
        await sendMessage(post());
        await settle();

        expect(await storedSettings(group)).toBeDefined();
    });
});

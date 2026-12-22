import { describe, expect, jest, test } from "bun:test";
import {
    botOwner,
    clickButton,
    createGroup,
    createUser,
    privateChat,
    sendMessage,
    settle,
    telegram,
} from "../../support/bot";
import { db } from "../../support/fakePrisma";
import { BLOCKED_STICKER_SET, sticker } from "./content";

const SETTINGS = { cas_check: false, media_restrict_type: "off" } as const;
const tooManyRequests = (retryAfter: number) => ({
    code: 429,
    description: `Too Many Requests: retry after ${retryAfter}`,
    retryAfter,
});

async function pass(seconds: number) {
    jest.advanceTimersByTime(seconds * 1000);
    await settle();
}

async function sendBlockedSticker() {
    const group = await createGroup({ owner: createUser(), settings: SETTINGS });
    await sendMessage({ chat: group, from: createUser(), ...sticker(BLOCKED_STICKER_SET) });
}

const attempts = (method: string) => telegram.calls(method).length;

describe("requests Telegram refuses for the moment", () => {
    test("a deletion is repeated after the time Telegram asked for", async () => {
        jest.useFakeTimers();
        telegram.fail("deleteMessage", tooManyRequests(7));

        await sendBlockedSticker();
        await pass(6);
        expect(attempts("deleteMessage")).toBe(1);
        await pass(1);

        expect(attempts("deleteMessage")).toBe(2);
        expect(telegram.calls("sendMessage")).toEqual([]);
    });

    test("after three repeats the bot gives up and tells its owner", async () => {
        jest.useFakeTimers();
        telegram.fail("deleteMessage", tooManyRequests(1), 100);

        await sendBlockedSticker();
        for (let second = 0; second < 10; second++) await pass(1);

        expect(attempts("deleteMessage")).toBe(4);
        expect(telegram.payloads("sendMessage")).toEqual([
            expect.objectContaining({
                chat_id: botOwner.id,
                text: expect.stringContaining("Too Many Requests"),
            }),
        ]);
    });

    test.each([
        [60, 2],
        [61, 1],
    ])(
        "a wait of %d seconds leads to %d attempts, because the limit is a minute",
        async (wait, expected) => {
            jest.useFakeTimers();
            telegram.fail("deleteMessage", tooManyRequests(wait));

            await sendBlockedSticker();
            await pass(wait);

            expect(attempts("deleteMessage")).toBe(expected);
        },
    );

    test.each([
        ["a server error", { code: 502, description: "Bad Gateway" }],
        ["a lost connection", "network" as const],
    ])("a deletion is repeated after %s", async (_, error) => {
        jest.useFakeTimers();
        telegram.fail("deleteMessage", error);

        await sendBlockedSticker();
        expect(attempts("deleteMessage")).toBe(1);
        await pass(60);

        expect(attempts("deleteMessage")).toBe(2);
        expect(telegram.calls("sendMessage")).toEqual([]);
    });

    test("a deletion that is not allowed is not repeated", async () => {
        jest.useFakeTimers();
        telegram.fail("deleteMessage", {
            code: 400,
            description: "Bad Request: message can't be deleted",
        });

        await sendBlockedSticker();
        await pass(60);

        expect(attempts("deleteMessage")).toBe(1);
    });

    test("a mute is not repeated", async () => {
        jest.useFakeTimers();
        telegram.fail("restrictChatMember", tooManyRequests(1));
        const group = await createGroup({ owner: createUser(), settings: { cas_check: false } });

        await sendMessage({ chat: group, from: createUser(), ...sticker(BLOCKED_STICKER_SET) });
        await pass(60);

        expect(attempts("restrictChatMember")).toBe(1);
    });

    test("an answer to a pressed button is repeated", async () => {
        jest.useFakeTimers();
        const user = createUser();
        await sendMessage({ chat: privateChat(user), from: user, text: "/settings" });
        telegram.fail("answerCallbackQuery", tooManyRequests(2));

        const pressed = clickButton(telegram.lastBotMessage(user.id), "?", user);
        await settle();
        expect(attempts("answerCallbackQuery")).toBe(1);
        await pass(2);
        await pressed;

        expect(attempts("answerCallbackQuery")).toBe(2);
    });

    test("the first message of a new chat waits for the chat info and the member count", async () => {
        jest.useFakeTimers();
        const group = await createGroup({
            title: "Book club",
            owner: createUser(),
            memberCount: 42,
        });
        telegram.fail("getChat", tooManyRequests(2));
        telegram.fail("getChatMemberCount", tooManyRequests(2));

        const received = sendMessage({
            chat: group,
            from: createUser(),
            ...sticker(BLOCKED_STICKER_SET),
        });
        await settle();
        for (let second = 0; second < 10; second++) await pass(1);
        await received;

        expect(db.groups.get(BigInt(group.id))).toMatchObject({
            name: "Book club",
            member_count: 42,
        });
        expect(telegram.calls("deleteMessage")).toHaveLength(1);
    });
});

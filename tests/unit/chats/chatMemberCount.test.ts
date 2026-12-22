import { describe, expect, jest, test } from "bun:test";
import { botOwner, sendMessage, settle, telegram, type IGroup } from "../../support/bot";
import { db } from "../../support/fakePrisma";
import { createChat } from "../fixtures";

const storedCount = (chat: IGroup) => db.groups.get(BigInt(chat.id))!.member_count;

/** Any change of settings also refreshes the stored number of members. */
async function changeSettings(chat: IGroup): Promise<void> {
    await sendMessage({ chat, from: botOwner, text: `!toggle ${chat.id} gif` });
}

function setMemberCount(chat: IGroup, memberCount: number): void {
    telegram.addChat({ info: chat, members: new Map(), memberCount });
}

describe("the stored number of chat members", () => {
    test("follows the chat", async () => {
        const chat = await createChat({ memberCount: 10 });
        setMemberCount(chat, 25);
        await changeSettings(chat);
        expect(storedCount(chat)).toBe(25);

        setMemberCount(chat, 40);
        await changeSettings(chat);
        expect(storedCount(chat)).toBe(40);
    });

    test("is kept when Telegram refuses to tell it", async () => {
        const chat = await createChat({ memberCount: 10 });
        telegram.fail(
            "getChatMemberCount",
            { code: 400, description: "Bad Request: not available" },
            2,
        );

        await changeSettings(chat);

        expect(storedCount(chat)).toBe(10);
    });

    // A limit of up to 60 seconds is waited out by the auto-retry plugin and never gets to this code.
    test("after a long rate limit is not asked again until the wait is over", async () => {
        jest.useFakeTimers();
        const chat = await createChat({ memberCount: 25 });
        db.groups.get(BigInt(chat.id))!.member_count = 1;
        const error = {
            code: 429,
            description: "Too Many Requests: retry after 100",
            retryAfter: 100,
        };
        telegram.fail("getChatMemberCount", error);

        await changeSettings(chat);
        jest.advanceTimersByTime(99_000);
        await changeSettings(chat);
        expect(telegram.payloads("getChatMemberCount")).toHaveLength(1);
        expect(storedCount(chat)).toBe(1);

        jest.advanceTimersByTime(2_000);
        await changeSettings(chat);
        expect(storedCount(chat)).toBe(25);
    });
});

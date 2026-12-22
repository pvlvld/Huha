import { describe, expect, test } from "bun:test";
import { botOwner, sendMessage, settle, telegram, type IGroup } from "../../support/bot";
import { db } from "../../support/fakePrisma";
import { createChat } from "./fixtures";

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

    // BUG?: the known number is overwritten with 0 when Telegram does not answer.
    test("becomes 0 when Telegram refuses to tell it", async () => {
        const chat = await createChat({ memberCount: 10 });
        telegram.fail("getChatMemberCount", { code: 400, description: "Bad Request: not available" }, 2);

        await changeSettings(chat);

        expect(storedCount(chat)).toBe(0);
    });

    // A limit of up to 60 seconds is waited out by the auto-retry plugin and never gets to this code.
    // BUG?: the wait is parsed from the start of the error text ("Too Many..."), which gives NaN, so the bot
    // repeats the request at once instead of waiting 101 seconds. Only the number found this way is cached.
    test("after a long rate limit is asked again at once, and then does not change until the next day", async () => {
        const chat = await createChat({ memberCount: 25 });
        db.groups.get(BigInt(chat.id))!.member_count = 1;
        const error = { code: 429, description: "Too Many Requests: retry after 100", retryAfter: 100 };
        telegram.fail("getChatMemberCount", error);

        await changeSettings(chat);
        for (let i = 0; i < 100 && storedCount(chat) !== 25; i++) await Bun.sleep(5);
        await settle();
        expect(storedCount(chat)).toBe(25);

        setMemberCount(chat, 40);
        await changeSettings(chat);
        expect(storedCount(chat)).toBe(25);
    });
});

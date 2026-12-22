import { describe, expect, jest, spyOn, test } from "bun:test";
import {
    botOwner,
    createGroup,
    createUser,
    sendMessage,
    settle,
    telegram,
} from "../../support/bot";
import { settingsCache } from "../../../src/modules/chat-settings/cache";
import prisma from "../../../src/infra/prisma";
import { db } from "../../support/fakePrisma";
import { textsTo } from "./helpers";

/** The bot asks about chats in the order they were stored, so the first getChat request is about `suspect`. */
async function setUp() {
    const admin = createUser();
    const suspect = await createGroup({ owner: admin, settings: { gif: false } });
    const active = await createGroup({ owner: createUser(), settings: { gif: false } });
    const isStored = () => db.groups.has(BigInt(suspect.id));
    const clean = () => sendMessage({ chat: active, from: botOwner, text: "!clean_groups" });
    return { admin, suspect, active, isStored, clean };
}

describe("!clean_groups", () => {
    test.each([
        { code: 403, description: "Forbidden: bot was kicked from the group chat" },
        { code: 400, description: "Bad Request: chat not found" },
        { code: 400, description: "Bad Request: group chat was upgraded to a supergroup chat" },
    ])("removes a chat when Telegram answers: $description", async (error) => {
        const { admin, active, isStored, clean } = await setUp();
        telegram.fail("getChat", error);

        await clean();

        expect(isStored()).toBe(false);
        expect(db.groups.has(BigInt(active.id))).toBe(true);
        expect(db.admins.has(BigInt(admin.id))).toBe(false); // was an admin only there
        expect(db.admins.size).toBe(1);
        expect(textsTo(botOwner)).toEqual([
            "Finished group cleaning!\n\nBefore: 2\nAfter:1\nDeleted:1",
        ]);
    });

    test("forgets what was cached about a removed chat", async () => {
        const { suspect, clean } = await setUp();
        await sendMessage({ chat: suspect, from: botOwner, text: "ok" });
        expect(settingsCache.get(suspect.id)).toBeDefined();
        telegram.fail("getChat", { code: 400, description: "Bad Request: chat not found" });

        await clean();

        expect(settingsCache.get(suspect.id)).toBeUndefined();
    });

    test("cleans up admins without chats once, however many chats it removes", async () => {
        const { clean } = await setUp();
        const cleanUp = spyOn(prisma.admin, "deleteMany");
        telegram.fail("getChat", { code: 400, description: "Bad Request: chat not found" }, 2);

        await clean();

        expect(textsTo(botOwner)[0]).toContain("Deleted:2");
        expect(cleanUp).toHaveBeenCalledTimes(1);
        cleanUp.mockRestore();
    });

    test("keeps chats the bot is in, and chats with any other error", async () => {
        const { isStored, clean } = await setUp();
        telegram.fail("getChat", { code: 400, description: "Bad Request: something else" });
        await clean();
        expect(isStored()).toBe(true);
        expect(textsTo(botOwner)).toEqual([
            "Finished group cleaning!\n\nBefore: 2\nAfter:2\nDeleted:0",
        ]);
    });

    test("waits out a rate limit instead of taking it for a lost chat", async () => {
        const { isStored, clean } = await setUp();
        jest.useFakeTimers();
        telegram.fail("getChat", {
            code: 429,
            description: "Too Many Requests: retry after 5",
            retryAfter: 5,
        });

        const done = clean();
        await settle();
        expect(textsTo(botOwner)).toEqual([]);
        jest.advanceTimersByTime(5_000);
        await done;

        expect(isStored()).toBe(true);
        expect(textsTo(botOwner)).toEqual([expect.stringContaining("Deleted:0")]);
    });
});

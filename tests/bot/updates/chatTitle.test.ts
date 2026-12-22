import { describe, expect, test } from "bun:test";
import {
    buttons,
    createGroup,
    createUser,
    privateChat,
    sendMessage,
    sendUpdate,
    telegram,
} from "../../support/bot";
import { breakDatabase, db } from "../../support/fakePrisma";

describe("a chat gets a new title", () => {
    test("the settings menu shows the new title, and the settings are kept", async () => {
        const owner = createUser();
        const settings = { cas_check: false, gif: false };
        const group = await createGroup({ title: "Book club", owner, settings });

        await sendMessage({
            chat: { ...group, title: "Film club" },
            from: owner,
            new_chat_title: "Film club",
        });

        expect(JSON.parse(db.groups.get(BigInt(group.id))!.settings)).toEqual(settings);
        await sendMessage({ chat: privateChat(owner), from: owner, text: "/settings" });
        const chats = buttons(telegram.lastBotMessage(owner.id)).flat();
        expect(chats).toContain("Film club");
        expect(chats).not.toContain("Book club");
    });

    test("a chat that is not stored is not an error", async () => {
        const owner = createUser();
        const group = await createGroup({ owner, settings: { cas_check: false } });
        await sendMessage({ chat: group, from: owner, text: "ok" });
        db.groups.delete(BigInt(group.id));

        await sendMessage({ chat: group, from: owner, new_chat_title: "Film club" });
    });

    test("a renamed channel is ignored", async () => {
        const channel = { id: -1_002_777_000_001, type: "channel", title: "News" } as const;

        await sendUpdate({
            channel_post: {
                message_id: 1,
                date: Math.floor(Date.now() / 1000),
                chat: channel,
                sender_chat: channel,
                new_chat_title: "More news",
            } as never,
        });

        expect(db.groups.size).toBe(0);
        expect(telegram.calls()).toEqual([]);
    });

    test("a database failure reaches the error handler of the bot", async () => {
        const owner = createUser();
        const group = await createGroup({
            title: "Book club",
            owner,
            settings: { cas_check: false },
        });
        await sendMessage({ chat: group, from: owner, text: "ok" });
        breakDatabase();

        const rename = sendMessage({ chat: group, from: owner, new_chat_title: "Film club" });

        await expect(rename).rejects.toThrow("Test database is down");
    });
});

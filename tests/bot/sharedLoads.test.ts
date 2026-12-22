import { expect, spyOn, test } from "bun:test";
import prisma from "../../src/infra/prisma";
import { getChatAdmins } from "../../src/modules/chats";
import { getChatSettings } from "../../src/modules/chat-settings";
import { bot, createGroup, createUser, telegram } from "../support/bot";
import { breakDatabase } from "../support/fakePrisma";

test("admins missing from the cache are asked for once, however many messages wait", async () => {
    const group = await createGroup({ owner: createUser(), settings: { gif: false } });

    const lists = await Promise.all(
        Array.from({ length: 5 }, () => getChatAdmins(bot.api, BigInt(group.id))),
    );

    expect(telegram.calls("getChatAdministrators")).toHaveLength(1);
    expect(new Set(lists).size).toBe(1);
});

test("settings missing from the cache are read once", async () => {
    const group = await createGroup({ owner: createUser(), settings: { gif: false } });
    const read = spyOn(prisma.group, "findUnique");

    const all = await Promise.all(
        Array.from({ length: 5 }, () => getChatSettings(bot.api, BigInt(group.id))),
    );

    expect(read).toHaveBeenCalledTimes(1);
    expect(all.map((settings) => settings.gif)).toEqual([false, false, false, false, false]);
    read.mockRestore();
});

test("a failed read is tried again", async () => {
    const chat_id = -1001999999999n;
    breakDatabase();
    await expect(getChatSettings(bot.api, chat_id)).rejects.toThrow("Test database is down");
    // The same promise would reject again without touching the database.
    const read = spyOn(prisma.group, "findUnique");
    await expect(getChatSettings(bot.api, chat_id)).rejects.toThrow("Test database is down");
    expect(read).toHaveBeenCalledTimes(1);
    read.mockRestore();
});

import { beforeEach, expect, test } from "bun:test";
import { bot, botOwner, createGroup, createUser, sendMessage, telegram } from "../support/bot";
import { breakDatabase } from "../support/fakePrisma";
import * as dbAdmin from "../../src/modules/chats/admins.repository";
import * as dbGroup from "../../src/modules/chats/chats.repository";
import { updateGroupsMemberCount } from "../../src/modules/chats/member-count.service";
import * as dbStats from "../../src/modules/stats/stats.repository";
import { getChatAdmins } from "../../src/modules/chats";
import { getChatSettings } from "../../src/modules/chat-settings";
import { collectLog } from "../support/logs";

const GROUP = { id: -1001n, name: "Book club", username: null, settings: "{}", member_count: 1 };
const ADMIN = {
    id: 1n,
    name: "Olena",
    username: null,
    status: "administrator",
    has_moder_perm: true,
} as const;
const STATS = {
    day: new Date("2030-01-31"),
    total_messages: 1,
    deleted_messages: 1,
    groups: 1,
    users: 1,
};

beforeEach(() => breakDatabase());

test.each([
    ["the number of groups", null, () => dbGroup.getGroupsCount()],
    ["the number of members", 0, () => dbGroup.getTotalMembersCount()],
    ["an admin", null, () => dbAdmin.get(ADMIN.id)],
    ["admins of a group", [], () => dbAdmin.getManyWithPerm(GROUP.id)],
    ["groups of an admin", [], () => dbAdmin.getAdminGroups(ADMIN.id)],
    ["statistics", null, () => dbStats.get(STATS.day)],
] as [string, unknown, () => Promise<unknown>][])(
    "reading %s gives an empty answer",
    async (_what, answer, read) => {
        expect(await read()).toEqual(answer);
    },
);

test.each([
    ["storing a new group", null, () => dbGroup.upsertGroupWithAdminsMany(GROUP, new Set([ADMIN]))],
    ["updating a group", null, () => dbGroup.update(GROUP)],
    ["removing a group", null, () => dbGroup.remove(GROUP.id)],
    ["removing an admin", undefined, () => dbAdmin.remove(ADMIN.id, GROUP.id)],
    ["the cleanup of admins", false, () => dbAdmin.removeAdminsWithoutGroups()],
    ["creating statistics", null, () => dbStats.create(STATS)],
    ["updating statistics", null, () => dbStats.update(STATS)],
    ["an upsert of statistics", null, () => dbStats.upsert(STATS)],
] as [string, unknown, () => Promise<unknown>][])(
    "%s fails quietly",
    async (_what, answer, write) => {
        expect(await write()).toEqual(answer);
    },
);

// A failed read of a group must not look like "no such group", or the defaults would replace its settings.
test("reading a group and storing one admin do throw", async () => {
    await expect(dbGroup.get(GROUP.id)).rejects.toThrow("Test database is down");
    await expect(dbAdmin.upsertAdminWithGroup(ADMIN, GROUP)).rejects.toThrow(
        "Test database is down",
    );
});

test("member counts that cannot be refreshed are logged", async () => {
    const logged = collectLog();
    expect(await updateGroupsMemberCount(bot.api)).toBe(false);

    expect(logged()).toContainEqual(expect.stringContaining("Test database is down"));
    expect(telegram.calls("sendMessage")).toEqual([]);
});

test("a chat still works with default settings and admins from Telegram", async () => {
    const owner = createUser();
    const group = await createGroup({ owner });

    expect(await getChatSettings(bot.api, BigInt(group.id), true)).toMatchObject({
        ru_remove: true,
        ru_threshold: 1,
    });
    expect(await getChatAdmins(bot.api, BigInt(group.id))).toMatchObject(
        new Set([{ id: BigInt(owner.id) }]),
    );
});

test("!ban still works", async () => {
    const group = await createGroup({ owner: createUser() });

    await sendMessage({ chat: group, from: botOwner, text: "!ban 12345" });

    expect(telegram.payloads("banChatMember")).toEqual([{ chat_id: group.id, user_id: 12345 }]);
});

test("a command that the bot may not delete is left alone", async () => {
    const group = await createGroup({ owner: createUser() });
    telegram.fail("deleteMessage", {
        code: 400,
        description: "Bad Request: message can't be deleted",
    });

    await sendMessage({ chat: group, from: botOwner, text: "/uatg" });

    expect(telegram.calls("sendMessage")).toHaveLength(1);
});

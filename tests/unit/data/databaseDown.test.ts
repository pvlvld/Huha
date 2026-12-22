import { beforeEach, expect, test } from "bun:test";
import { createGroup, createUser, telegram } from "../../support/bot";
import { breakDatabase } from "../../support/fakePrisma";
import { OWNER_ID } from "../../support/env";
import * as dbAdmin from "../../../src/db/admin";
import * as dbGroup from "../../../src/db/group";
import * as dbStats from "../../../src/db/stats";
import { getChatAdmins } from "../../../src/helpers/getChatAdmins";
import { getChatSettings } from "../../../src/helpers/chatSettings";

const GROUP = { id: -1001n, name: "Book club", username: null, settings: "{}", member_count: 1 };
const ADMIN = { id: 1n, name: "Olena", username: null, status: "administrator", has_moder_perm: true } as const;
const STATS = { day: new Date("2030-01-31"), total_messages: 1, deleted_messages: 1, groups: 1, users: 1 };

beforeEach(() => breakDatabase());

test.each([
    ["a group", null, () => dbGroup.get(GROUP.id)],
    ["the number of groups", null, () => dbGroup.getGroupsCount()],
    ["the number of members", 0, () => dbGroup.getTotalMembersCount()],
    ["an admin", null, () => dbAdmin.get(ADMIN.id)],
    ["admins of a group", [], () => dbAdmin.getManyWithPerm(GROUP.id)],
    ["groups of an admin", [], () => dbAdmin.getAdminGroups(ADMIN.id)],
    ["statistics", null, () => dbStats.get(STATS.day)],
] as [string, unknown, () => Promise<unknown>][])("reading %s gives an empty answer", async (_what, answer, read) => {
    expect(await read()).toEqual(answer);
});

test.each([
    ["storing a new group", null, () => dbGroup.upsertGroupWithAdminsMany(GROUP, new Set([ADMIN]))],
    ["updating a group", null, () => dbGroup.update(GROUP)],
    ["removing a group", null, () => dbGroup.remove(GROUP.id)],
    ["removing an admin", undefined, () => dbAdmin.remove(ADMIN.id, GROUP.id)],
    ["the cleanup of admins", false, () => dbAdmin.removeAdminsWithoutGroups()],
    ["creating statistics", null, () => dbStats.create(STATS)],
    ["updating statistics", null, () => dbStats.update(STATS)],
    ["an upsert of statistics", null, () => dbStats.upsert(STATS)],
] as [string, unknown, () => Promise<unknown>][])("%s fails quietly", async (_what, answer, write) => {
    expect(await write()).toEqual(answer);
});

test("the lists for a broadcast and storing one admin do throw", async () => {
    await expect(dbGroup.getAllGroupsId()).rejects.toThrow("Test database is down");
    await expect(dbAdmin.getAllAdminId()).rejects.toThrow("Test database is down");
    await expect(dbAdmin.upsertAdminWithGroup(ADMIN, GROUP)).rejects.toThrow("Test database is down");
});

test("the bot owner is told when member counts cannot be refreshed", async () => {
    expect(await dbGroup.updateGroupsMemberCount()).toBe(false);

    expect(telegram.payloads("sendMessage")).toEqual([
        { chat_id: OWNER_ID, text: expect.stringContaining("Test database is down") },
    ]);
});

test("a chat still works with default settings and admins from Telegram", async () => {
    const owner = createUser();
    const group = await createGroup({ owner });

    expect(await getChatSettings(BigInt(group.id))).toMatchObject({ ru_remove: true, ru_threshold: 1 });
    expect(await getChatAdmins(BigInt(group.id))).toMatchObject(new Set([{ id: BigInt(owner.id) }]));
});

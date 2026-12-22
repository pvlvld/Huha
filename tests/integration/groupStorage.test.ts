import { beforeEach, expect, test } from "bun:test";
import { describeIntegration, eventually } from "../support/integration";
import { newAdmin, newGroup } from "./records";
import * as dbAdmin from "../../src/modules/chats/admins.repository";
import * as dbGroup from "../../src/modules/chats/chats.repository";
import prisma from "../../src/infra/prisma";

describeIntegration("group rows in Postgres", () => {
    // Totals cover the whole table, so every test starts without rows from the previous ones.
    beforeEach(async () => {
        await prisma.group.deleteMany();
        await prisma.admin.deleteMany();
    });

    test("a new group is stored together with its admins", async () => {
        const group = newGroup({ username: "book_club", settings: '{"gif":false}' });
        const owner = newAdmin({ name: "Taras", username: "taras_test", status: "creator" });
        const helper = newAdmin({ has_moder_perm: false });

        await dbGroup.upsertGroupWithAdminsMany(group, new Set([owner, helper]));

        expect(await dbGroup.get(group.id)).toEqual(group);
        const admins = await dbAdmin.getManyWithPerm(group.id);
        expect(admins).toHaveLength(2);
        expect(admins).toEqual(expect.arrayContaining([owner, helper]));
    });

    test("storing a known group again updates its columns and leaves its admins alone", async () => {
        const group = newGroup();
        const admin = newAdmin();
        await dbGroup.upsertGroupWithAdminsMany(group, new Set([admin]));

        const renamed = {
            ...group,
            name: "Film club",
            settings: '{"gif":false}',
            member_count: 25,
        };
        await dbGroup.upsertGroupWithAdminsMany(renamed, new Set([newAdmin()]));

        expect(await dbGroup.get(group.id)).toEqual(renamed);
        expect(await dbAdmin.getManyWithPerm(group.id)).toEqual([admin]);
    });

    test("a new group is stored when one of its admins is already known from another group", async () => {
        const known = newAdmin();
        const first = newGroup();
        await dbGroup.upsertGroupWithAdminsMany(first, new Set([known]));
        const second = newGroup();
        const added = newAdmin();

        await dbGroup.upsertGroupWithAdminsMany(second, new Set([known, added]));

        expect(await dbGroup.get(second.id)).toEqual(second);
        const ids = (await dbAdmin.getManyWithPerm(second.id)).map((admin) => admin.id);
        expect(ids.sort()).toEqual([known.id, added.id].sort());
        expect(await dbAdmin.getManyWithPerm(first.id)).toEqual([known]);
    });

    test("an update changes only the given group", async () => {
        const group = newGroup();
        const other = newGroup({ name: "Chess club" });
        await dbGroup.upsertGroupWithAdminsMany(group, new Set());
        await dbGroup.upsertGroupWithAdminsMany(other, new Set());

        const changed = {
            ...group,
            name: "Film club",
            username: "film_club",
            settings: '{"gif":false}',
        };
        await dbGroup.update(changed);

        expect(await dbGroup.get(group.id)).toEqual(changed);
        expect(await dbGroup.get(other.id)).toEqual(other);
    });

    test("updating or removing an unknown group changes nothing and does not throw", async () => {
        const known = newGroup();
        await dbGroup.upsertGroupWithAdminsMany(known, new Set());

        expect(await dbGroup.update(newGroup())).toBeNull();
        expect(await dbGroup.remove(newGroup().id)).toBeNull();

        expect(await prisma.group.findMany({ select: { id: true } })).toEqual([{ id: known.id }]);
    });

    test("groups removed at the same time leave no rows behind", async () => {
        const shared = newAdmin();
        const groups = [newGroup(), newGroup(), newGroup()];
        for (const group of groups) await dbAdmin.upsertAdminWithGroup(shared, group);

        await Promise.all(groups.map((group) => dbGroup.remove(group.id)));

        await eventually(async () => {
            expect(await prisma.group.count()).toBe(0);
            expect(await prisma.admin.count()).toBe(0);
        });
        expect(await prisma.adminToGroup.count()).toBe(0);
    });
});

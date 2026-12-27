import { expect, test } from "bun:test";
import "../support/bot";
import { describeIntegration } from "../support/integration";
import { newAdmin, newGroup } from "./records";
import * as dbAdmin from "../../src/modules/chats/admins.repository";
import * as dbGroup from "../../src/modules/chats/chats.repository";
import prisma from "../../src/infra/prisma";

describeIntegration("admin rows in Postgres", () => {
    test("storing an admin of an unknown group also stores the group", async () => {
        const group = newGroup({ settings: '{"gif":false}' });
        const admin = newAdmin({ username: "olena_test", status: "creator" });

        await dbAdmin.upsertAdminWithGroup(admin, group);

        expect(await dbGroup.get(group.id)).toEqual(group);
        expect(await dbAdmin.getManyWithPerm(group.id)).toEqual([admin]);
    });

    test("one person can have different rights in different groups", async () => {
        const [first, second] = [newGroup(), newGroup()];
        const admin = newAdmin({ status: "creator" });

        await dbAdmin.upsertAdminWithGroup(admin, first);
        await dbAdmin.upsertAdminWithGroup(
            { ...admin, status: "administrator", has_moder_perm: false },
            second,
        );

        expect(await dbAdmin.getManyWithPerm(first.id)).toMatchObject([
            { status: "creator", has_moder_perm: true },
        ]);
        expect(await dbAdmin.getManyWithPerm(second.id)).toMatchObject([
            { status: "administrator", has_moder_perm: false },
        ]);
        const groups = await dbAdmin.getAdminGroups(admin.id);
        expect(groups.map((group) => group.id).sort()).toEqual([first.id, second.id].sort());
    });

    test("new rights and new names replace the old ones, and the group is left as it was", async () => {
        const group = newGroup();
        const admin = newAdmin({ name: "Olena", username: "olena_test" });
        await dbAdmin.upsertAdminWithGroup(admin, group);

        await dbAdmin.upsertAdminWithGroup(
            {
                ...admin,
                name: "Olha",
                username: "olha_test",
                status: "creator",
                has_moder_perm: false,
            },
            { ...group, name: "Film club" },
        );

        expect(await dbAdmin.getManyWithPerm(group.id)).toEqual([
            {
                ...admin,
                name: "Olha",
                username: "olha_test",
                status: "creator",
                has_moder_perm: false,
            },
        ]);
        expect((await dbGroup.get(group.id))?.name).toBe("Book club");
    });

    test("a known person added to another group gets their current name, and a dropped username is cleared", async () => {
        const [first, second] = [newGroup(), newGroup()];
        const admin = newAdmin({ name: "Olena", username: "olena_gone" });
        await dbAdmin.upsertAdminWithGroup(admin, first);

        await dbAdmin.upsertAdminWithGroup({ ...admin, name: "Olha", username: null }, second);

        expect(await dbAdmin.getManyWithPerm(first.id)).toMatchObject([
            { name: "Olha", username: null },
        ]);
    });

    test("removing an admin from one group keeps the person and their other groups", async () => {
        const [left, kept] = [newGroup(), newGroup()];
        const admin = newAdmin();
        const colleague = newAdmin();
        await dbAdmin.upsertAdminWithGroup(admin, left);
        await dbAdmin.upsertAdminWithGroup(colleague, left);
        await dbAdmin.upsertAdminWithGroup(admin, kept);

        await dbAdmin.remove(admin.id, left.id);

        expect(await dbAdmin.getManyWithPerm(left.id)).toEqual([colleague]);
        expect(await dbAdmin.getManyWithPerm(kept.id)).toEqual([admin]);
    });

    test("removing someone who is not an admin does nothing", async () => {
        const group = newGroup();
        const admin = newAdmin();
        await dbAdmin.upsertAdminWithGroup(admin, group);

        await dbAdmin.remove(newAdmin().id, group.id);
        await dbAdmin.remove(admin.id, newGroup().id);

        expect(await dbAdmin.getManyWithPerm(group.id)).toEqual([admin]);
    });

    test("the cleanup deletes only people who moderate no group, even when it runs twice at once", async () => {
        const group = newGroup();
        const active = newAdmin();
        const former = [newAdmin(), newAdmin(), newAdmin()];
        for (const admin of [active, ...former]) await dbAdmin.upsertAdminWithGroup(admin, group);
        for (const admin of former) await dbAdmin.remove(admin.id, group.id);
        expect(await prisma.admin.findUnique({ where: { id: former[0].id } })).not.toBeNull();

        await Promise.all([
            dbAdmin.removeAdminsWithoutGroups(),
            dbAdmin.removeAdminsWithoutGroups(),
        ]);

        for (const admin of former)
            expect(await prisma.admin.findUnique({ where: { id: admin.id } })).toBeNull();
        expect(await dbAdmin.getManyWithPerm(group.id)).toEqual([active]);
    });

    test("deleting a person removes their rights but not the group", async () => {
        const group = newGroup();
        const admin = newAdmin();
        await dbAdmin.upsertAdminWithGroup(admin, group);

        await prisma.admin.delete({ where: { id: admin.id } });

        expect(await dbAdmin.getManyWithPerm(group.id)).toEqual([]);
        expect(await dbGroup.get(group.id)).toEqual(group);
    });
});

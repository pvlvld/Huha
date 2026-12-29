import { expect, test } from "bun:test";
import { bot, createGroup, createUser } from "../support/bot";
import { describeIntegration, eventually } from "../support/integration";
import { services } from "../support/mode";
import { newAdmin, newGroup } from "./records";
import * as dbAdmin from "../../src/modules/chats/admins.repository";
import * as dbGroup from "../../src/modules/chats/chats.repository";
import { getChatAdminsCache } from "../../src/modules/chats/admins.service";
import { getChatSettings } from "../../src/modules/chat-settings";

/**
 * Forces the race instead of hoping for it. Another connection inserts a row without committing, so queries
 * of the bot do not see it, try to insert the same row and wait. Once all of them wait, the other one commits.
 */
async function whileInserting(
    insert: string | string[],
    waiting: number,
    work: () => Promise<unknown>,
): Promise<void> {
    const { database, schema } = services!;
    const rival = new Bun.SQL(database.href, { max: 1 });
    const observer = new Bun.SQL(database.href, { max: 1 });
    try {
        await rival.unsafe(`SET search_path TO "${schema}"`);
        await rival.unsafe("BEGIN");
        for (const statement of [insert].flat()) await rival.unsafe(statement);
        const done = work();
        await eventually(async () => {
            const blocked = await observer.unsafe(
                `SELECT pid FROM pg_stat_activity WHERE wait_event_type = 'Lock' AND query LIKE '%"${schema}"%'`,
            );
            expect(blocked).toHaveLength(waiting);
        });
        await rival.unsafe("COMMIT");
        await done;
    } finally {
        await rival.close();
        await observer.close();
    }
}

describeIntegration("admins stored at the same time", () => {
    test("admins are stored when something else creates their group at the same moment", async () => {
        const group = newGroup();
        const admins = [newAdmin(), newAdmin(), newAdmin()];

        await whileInserting(
            `INSERT INTO "Group" (id, name, settings) VALUES (${group.id}, 'Book club', '{}')`,
            admins.length,
            () => Promise.all(admins.map((admin) => dbAdmin.upsertAdminWithGroup(admin, group))),
        );

        expect(await dbAdmin.getManyWithPerm(group.id)).toHaveLength(admins.length);
    });

    test.each(["Group", "Admin"])(
        "a new chat is stored with its settings and admins when its %s appears at the same moment",
        async (table) => {
            const group = { ...newGroup(), settings: '{"gif":false}' };
            const admins = [newAdmin(), newAdmin()];
            const rival =
                table === "Group"
                    ? `INSERT INTO "Group" (id, name, settings) VALUES (${group.id}, 'Old', '{}')`
                    : `INSERT INTO "Admin" (id, name) VALUES (${admins[0].id}, 'Olena')`;

            await whileInserting(rival, 1, () => dbGroup.upsertGroupWithAdminsMany(group, admins));

            expect(await dbGroup.get(group.id)).toMatchObject({ settings: group.settings });
            // Whoever inserted the group stores its admins too.
            if (table === "Admin")
                expect(await dbAdmin.getManyWithPerm(group.id)).toHaveLength(admins.length);
        },
    );

    test("an admin new to the bot is stored when another group adds them at the same moment", async () => {
        const group = newGroup();
        const admin = newAdmin();

        await whileInserting(
            `INSERT INTO "Admin" (id, name) VALUES (${admin.id}, 'Olena')`,
            1,
            () => dbAdmin.upsertAdminWithGroup(admin, group),
        );

        expect(await dbAdmin.getManyWithPerm(group.id)).toMatchObject([{ id: admin.id }]);
    });

    test("the cleanup keeps an admin who gets a group while it runs", async () => {
        const group = newGroup();
        const admin = newAdmin();
        await dbAdmin.upsertAdminWithGroup(admin, group);
        await dbAdmin.remove(admin.id, group.id);

        // The lock holds back the delete, but not the reads before it.
        await whileInserting(
            [
                `LOCK TABLE "Admin" IN EXCLUSIVE MODE`,
                `INSERT INTO "AdminToGroup" ("adminId", "groupId", has_moder_perm) VALUES (${admin.id}, ${group.id}, true)`,
            ],
            1,
            () => dbAdmin.removeAdminsWithoutGroups(),
        );

        expect(await dbAdmin.getManyWithPerm(group.id)).toMatchObject([{ id: admin.id }]);
    });

    test("a chat with many admins that the bot sees for the first time is stored with all of them", async () => {
        const admins = Array.from({ length: 6 }, () => createUser());
        const group = await createGroup({ owner: admins[0], admins: admins.slice(1) });
        const id = BigInt(group.id);

        await getChatSettings(bot.api, id);

        await eventually(async () => {
            expect(getChatAdminsCache(id).size).toBe(6);
            expect((await dbAdmin.getManyWithPerm(id)).length).toBe(6);
        });
    });
});

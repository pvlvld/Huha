import { expect, test } from "bun:test";
import { createGroup, createUser } from "../support/bot";
import { describeIntegration, eventually } from "../support/integration";
import { services } from "../support/mode";
import { newAdmin, newGroup } from "./records";
import * as dbAdmin from "../../src/db/admin";
import * as dbGroup from "../../src/db/group";
import { getChatAdminsCache } from "../../src/helpers/getChatAdmins";
import { getChatSettings } from "../../src/helpers/chatSettings";

/**
 * Forces the race instead of hoping for it. Another connection inserts a row without committing, so queries
 * of the bot do not see it, try to insert the same row and wait. Once all of them wait, the other one commits.
 */
async function whileInserting(insert: string, waiting: number, work: () => Promise<unknown>): Promise<void> {
    const { database, schema } = services!;
    const rival = new Bun.SQL(database.href, { max: 1 });
    const observer = new Bun.SQL(database.href, { max: 1 });
    try {
        await rival.unsafe(`SET search_path TO "${schema}"`);
        await rival.unsafe("BEGIN");
        await rival.unsafe(insert);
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
    test("admins are lost when something else creates their group at the same moment", async () => {
        const group = newGroup();
        const admins = [newAdmin(), newAdmin(), newAdmin()];
        const store = () => Promise.all(admins.map((admin) => dbAdmin.upsertAdminWithGroup(admin, group)));

        await whileInserting(
            `INSERT INTO "Group" (id, name, settings) VALUES (${group.id}, 'Book club', '{}')`,
            admins.length,
            store,
        );

        // BUG?: createAdminWithGroup logs the unique constraint error and resolves, so upsertAdminWithGroup never
        // reaches its fallback and the caller believes that everybody is stored.
        expect(await dbGroup.get(group.id)).not.toBeNull();
        expect(await dbAdmin.getManyWithPerm(group.id)).toEqual([]);

        // Nothing is broken for good: the next attempt stores them.
        await store();
        expect(await dbAdmin.getManyWithPerm(group.id)).toHaveLength(admins.length);
    });

    test("an admin new to the bot is lost in a group when another group adds them at the same moment", async () => {
        const group = newGroup();
        const admin = newAdmin();

        await whileInserting(`INSERT INTO "Admin" (id, name) VALUES (${admin.id}, 'Olena')`, 1, () =>
            dbAdmin.upsertAdminWithGroup(admin, group),
        );

        // BUG?: the same swallowed error. The insert is one transaction, so the group is not stored either.
        expect(await dbAdmin.getManyWithPerm(group.id)).toEqual([]);
        expect(await dbGroup.get(group.id)).toBeNull();
    });

    test("a chat with many admins that the bot sees for the first time is stored with at least one of them", async () => {
        const admins = Array.from({ length: 6 }, () => createUser());
        const group = await createGroup({ owner: admins[0], admins: admins.slice(1) });
        const id = BigInt(group.id);

        await getChatSettings(id);

        // BUG?: usually only one of the six is stored, because their inserts race to create the group (see above).
        // How many survive depends on timing, so only the lower limit is certain. The bot itself knows all of them.
        await eventually(async () => {
            expect(getChatAdminsCache(id).size).toBe(6);
            expect((await dbAdmin.getManyWithPerm(id)).length).toBeGreaterThanOrEqual(1);
        });
    });
});

import { expect, test } from "bun:test";
import { getSlowModeRestrictionKey } from "../../src/modules/chat-settings/slow-mode-keys";
import {
    botOwner,
    administrator,
    createGroup,
    createUser,
    sendMessage,
    storedSettings,
} from "../support/bot";
import { describeIntegration, eventually } from "../support/integration";
import { getAdminGroups } from "../../src/modules/chat-settings/settings-access.service";
import * as dbAdmin from "../../src/modules/chats/admins.repository";
import * as dbGroup from "../../src/modules/chats/chats.repository";
import prisma from "../../src/infra/prisma";
import redis from "../../src/infra/redis";

describeIntegration("admins and groups in Postgres", () => {
    test("an admin sees only the groups they moderate", async () => {
        const admin = createUser();
        const mine = await createGroup({
            title: "Mine",
            admins: [admin],
            settings: { gif: false },
        });
        await createGroup({
            title: "Someone else's",
            owner: createUser(),
            settings: { gif: false },
        });

        const groups = await dbAdmin.getAdminGroups(BigInt(admin.id));

        expect(groups).toHaveLength(1);
        expect(groups[0]).toMatchObject({
            id: BigInt(mine.id),
            name: "Mine",
            settings: '{"gif":false}',
        });
    });

    test("lists a chat only for the creator and for admins with both moderator rights", async () => {
        const [owner, weak] = [createUser(), createUser()];
        const group = await createGroup({
            owner,
            admins: [administrator(weak, { can_restrict_members: false })],
            settings: { gif: false },
        });

        expect(await dbAdmin.getAdminGroups(BigInt(owner.id))).toMatchObject([
            { id: BigInt(group.id) },
        ]);
        expect(await dbAdmin.getAdminGroups(BigInt(weak.id))).toMatchObject([
            { has_moder_perm: false },
        ]);
        expect(await getAdminGroups(BigInt(owner.id))).toHaveProperty(String(group.id));
        expect(await getAdminGroups(BigInt(weak.id))).toEqual({});
    });

    test("removing a group also removes admins who have no other group", async () => {
        const onlyHere = createUser();
        const elsewhereToo = createUser();
        const removed = await createGroup({
            admins: [onlyHere, elsewhereToo],
            settings: { gif: false },
        });
        const kept = await createGroup({ admins: [elsewhereToo], settings: { gif: false } });

        await dbGroup.remove(BigInt(removed.id));
        await dbAdmin.removeAdminsWithoutGroups();

        expect(await dbGroup.get(BigInt(removed.id))).toBeNull();
        expect(await prisma.admin.findUnique({ where: { id: BigInt(onlyHere.id) } })).toBeNull();
        expect(await dbAdmin.getManyWithPerm(BigInt(kept.id))).toEqual([
            {
                id: BigInt(elsewhereToo.id),
                name: "Olena",
                username: null,
                status: "administrator",
                has_moder_perm: true,
            },
        ]);
    });

    test("a setting changed by a command survives in the database", async () => {
        const owner = createUser();
        const group = await createGroup({ owner, settings: { ru_threshold: 3 } });

        await sendMessage({ chat: group, from: botOwner, text: `!toggle ${group.id} ru_translit` });

        await eventually(async () => {
            expect(await storedSettings(group)).toMatchObject({
                ru_threshold: 3,
                ru_translit: true,
            });
        });
    });

    test("a slow mode limit lasts for the configured number of minutes", async () => {
        const group = await createGroup({
            owner: createUser(),
            settings: { slow_mode: true, slow_mode_minutes: 2, cas_check: false },
        });
        const user = createUser();
        const key = getSlowModeRestrictionKey(group.id, user.id);
        expect(await redis.ttl(key)).toBe(-2);

        await sendMessage({ chat: group, from: user, text: "Добрий день" });

        await eventually(async () => expect(await redis.ttl(key)).toBeWithin(115, 121));
    });

    test("a chat the bot left keeps its settings and loses its admins, others do not", async () => {
        const [owner, onlyHere] = [createUser(), createUser()];
        const gone = await createGroup({ owner, admins: [onlyHere], settings: { gif: false } });
        const kept = await createGroup({ owner, settings: { gif: false } });

        // Telegram may report one removal twice.
        for (let report = 0; report < 2; report++) {
            await dbAdmin.removeAllOfGroup(BigInt(gone.id));
            await dbAdmin.removeAdminsWithoutGroups();
        }

        expect(await storedSettings(gone)).toEqual({ gif: false });
        expect(await dbAdmin.getManyWithPerm(BigInt(gone.id))).toEqual([]);
        expect(await dbAdmin.getManyWithPerm(BigInt(kept.id))).toHaveLength(1);
        expect(await prisma.admin.findUnique({ where: { id: BigInt(onlyHere.id) } })).toBeNull();
    });
});

import { expect, test } from "bun:test";
import {
    restrictUserInSlowMode,
    isUserSlowModeRestricted,
} from "../../src/modules/moderation/slow-mode.service";
import {
    bot,
    botOwner,
    administrator,
    createGroup,
    createUser,
    sendMessage,
    storedSettings,
} from "../support/bot";
import { describeIntegration, eventually } from "../support/integration";
import { getAdminGroups } from "../../src/modules/chat-settings/settingsAccess";
import * as dbAdmin from "../../src/modules/chats/admins.repository";
import * as dbGroup from "../../src/modules/chats/chats.repository";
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

        expect(await dbGroup.get(BigInt(removed.id))).toBeNull();
        // The cleanup of admins is not awaited by remove().
        await eventually(async () => expect(await dbAdmin.get(BigInt(onlyHere.id))).toBeNull());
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
            settings: { slow_mode_minutes: 2 },
        });
        const user = createUser();
        expect(await isUserSlowModeRestricted(group.id, user.id)).toBe(false);

        await restrictUserInSlowMode(bot.api, group.id, user.id);

        expect(await isUserSlowModeRestricted(group.id, user.id)).toBe(true);
        const [key] = await redis.keys(`*${group.id}*${user.id}*`);
        expect(await redis.ttl(key)).toBeWithin(115, 121);
    });
});

import { describe, expect, jest, test } from "bun:test";
import {
    administrator,
    createGroup,
    createUser,
    creator,
    member,
    sendUpdate,
    settle,
    telegram,
    type IGroup,
} from "../../support/bot";
import { db } from "../../support/fakePrisma";
import { getChatAdmins, refreshChatAdmins } from "../../../src/helpers/getChatAdmins";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const REFUSED = { code: 400, description: "Bad Request: member list is inaccessible" };

const adminIds = async (group: IGroup) => [...(await getChatAdmins(BigInt(group.id)))].map((admin) => Number(admin.id));
const storedAdminIds = (group: IGroup) =>
    [...db.links.values()].filter((link) => link.groupId === BigInt(group.id)).map((link) => Number(link.adminId));

describe("admins of a chat", () => {
    test("come from Telegram the first time, without bots, and are saved", async () => {
        const owner = createUser({ first_name: "Taras", last_name: "Koval", username: "taras_test" });
        const moderator = createUser({ first_name: "Olena" });
        const cannotDelete = createUser();
        const cannotRestrict = createUser();
        const group = await createGroup({
            owner,
            admins: [
                moderator,
                administrator(cannotDelete, { can_delete_messages: false }),
                administrator(cannotRestrict, { can_restrict_members: false }),
                createUser({ is_bot: true }),
            ],
            members: [createUser()],
        });

        const expected = [
            {
                id: BigInt(owner.id),
                name: "Taras Koval",
                username: "taras_test",
                status: "creator",
                has_moder_perm: true,
            },
            {
                id: BigInt(moderator.id),
                name: "Olena",
                username: null,
                status: "administrator",
                has_moder_perm: true,
            },
            expect.objectContaining({ id: BigInt(cannotDelete.id), has_moder_perm: false }),
            expect.objectContaining({ id: BigInt(cannotRestrict.id), has_moder_perm: false }),
        ];
        expect([...(await getChatAdmins(BigInt(group.id)))]).toEqual(expected as never);
        await settle();
        expect(storedAdminIds(group)).toEqual([owner, moderator, cannotDelete, cannotRestrict].map((user) => user.id));
    });

    test("are remembered for six hours", async () => {
        jest.useFakeTimers();
        const [owner, former] = [createUser(), createUser()];
        const group = await createGroup({ owner, admins: [former], settings: { gif: false } });
        await adminIds(group);
        telegram.removeMember(group.id, former.id);

        jest.advanceTimersByTime(6 * HOUR - MINUTE);
        expect(await adminIds(group)).toEqual([owner.id, former.id]);

        jest.advanceTimersByTime(2 * MINUTE);
        expect(await adminIds(group)).toEqual([owner.id]);
    });

    test("come from the database when Telegram does not give them", async () => {
        const [owner, helper] = [createUser(), createUser()];
        const group = await createGroup({ owner, admins: [helper], settings: { gif: false } });
        telegram.fail("getChatAdministrators", REFUSED);

        expect(await adminIds(group)).toEqual([owner.id, helper.id]);
    });

    test("are asked for again next time when neither Telegram nor the database has them", async () => {
        const owner = createUser();
        const group = await createGroup({ owner });
        telegram.fail("getChatAdministrators", REFUSED);

        expect(await adminIds(group)).toEqual([]);
        expect(await adminIds(group)).toEqual([owner.id]);
    });

    test("stay as stored when only bots are left as admins", async () => {
        const former = createUser();
        const group = await createGroup({ admins: [former], settings: { gif: false } });
        telegram.removeMember(group.id, former.id);

        // BUG?: "no human admins" is treated like a failed request, so former admins keep their power over the bot.
        expect(await adminIds(group)).toEqual([former.id]);
    });

    test("are not available while Telegram refuses the chat itself, but can be asked for again", async () => {
        const owner = createUser();
        const group = await createGroup({ owner, settings: { gif: false } });
        telegram.fail("getChat", { code: 400, description: "Bad Request: chat not found" });

        // BUG?: the list from Telegram is already there and only saving it failed.
        await expect(getChatAdmins(BigInt(group.id))).rejects.toThrow("chat not found");
        await settle();
        expect(await adminIds(group)).toEqual([owner.id]);
    });

    test("include the only admin even after they lose the role", async () => {
        const former = createUser();
        const group = await createGroup({ admins: [former], settings: { gif: false } });
        await adminIds(group);
        telegram.removeMember(group.id, former.id);

        await sendUpdate({
            chat_member: {
                chat: group,
                from: createUser(),
                date: Math.floor(Date.now() / 1000),
                old_chat_member: administrator(former) as never,
                new_chat_member: member(former),
            },
        });

        // BUG?: the database is updated, but the cache ignores the now empty list and keeps the old one.
        expect(storedAdminIds(group)).toEqual([]);
        expect(await adminIds(group)).toEqual([former.id]);
    });
});

describe("a forced refresh of admins", () => {
    test("picks up changes, at most once a minute for each chat", async () => {
        // lru-cache remembers the current time until a 1 ms timer fires. Let one from a previous test finish.
        await Bun.sleep(5);
        jest.useFakeTimers();
        // The fake performance.now() starts at 0, and lru-cache takes a start time of 0 for "never expires".
        jest.advanceTimersByTime(1);
        const [owner, promoted] = [createUser(), createUser()];
        const group = await createGroup({ owner, settings: { gif: false } });
        const otherGroup = await createGroup({ owner, settings: { gif: false } });
        const id = BigInt(group.id);
        await adminIds(group);

        const promote = () =>
            telegram.addChat({
                info: group,
                members: new Map([creator(owner), administrator(promoted)].map((admin) => [admin.user.id, admin])),
                memberCount: 10,
            });
        promote();
        expect(await refreshChatAdmins(id)).toBe(true);
        expect(await adminIds(group)).toEqual([owner.id, promoted.id]);

        telegram.removeMember(group.id, promoted.id);
        jest.advanceTimersByTime(MINUTE - 1000);
        expect(await refreshChatAdmins(id)).toBe(false);
        expect(await adminIds(group)).toEqual([owner.id, promoted.id]);
        expect(await refreshChatAdmins(BigInt(otherGroup.id))).toBe(true);

        jest.advanceTimersByTime(2000);
        expect(await refreshChatAdmins(id)).toBe(true);
        expect(await adminIds(group)).toEqual([owner.id]);
        jest.advanceTimersByTime(1); // the same timer again, for the next test
    });

    test("keeps the old list when Telegram fails, and the failure also counts as the attempt of that minute", async () => {
        const owner = createUser();
        const group = await createGroup({ owner, settings: { gif: false } });
        await adminIds(group);
        telegram.fail("getChatAdministrators", REFUSED);

        expect(await refreshChatAdmins(BigInt(group.id))).toBe(false);
        expect(await adminIds(group)).toEqual([owner.id]);
        expect(await refreshChatAdmins(BigInt(group.id))).toBe(false);
    });
});

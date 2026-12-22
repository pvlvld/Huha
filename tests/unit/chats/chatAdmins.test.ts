import { describe, expect, jest, mock, spyOn, test } from "bun:test";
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
import * as dbAdmin from "../../../src/modules/chats/admins.repository";
import { bot } from "../../support/bot";
import { getChatAdmins } from "../../../src/modules/chats";
import { refreshChatAdmins } from "../../../src/modules/chats/admins.service";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const REFUSED = { code: 400, description: "Bad Request: member list is inaccessible" };

const adminIds = async (group: IGroup) =>
    [...(await getChatAdmins(bot.api, BigInt(group.id))).values()].map((admin) => Number(admin.id));
const storedAdminIds = (group: IGroup) =>
    [...db.links.values()]
        .filter((link) => link.groupId === BigInt(group.id))
        .map((link) => Number(link.adminId));

describe("admins of a chat", () => {
    test("come from Telegram the first time, without bots, and are saved", async () => {
        const owner = createUser({
            first_name: "Taras",
            last_name: "Koval",
            username: "taras_test",
        });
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
        expect([...(await getChatAdmins(bot.api, BigInt(group.id))).values()]).toEqual(
            expected as never,
        );
        await settle();
        expect(storedAdminIds(group)).toEqual(
            [owner, moderator, cannotDelete, cannotRestrict].map((user) => user.id),
        );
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

    test.each([
        ["the database has them", true],
        ["nobody has them", false],
    ])("are asked for again a minute after a failure when %s", async (_, stored) => {
        jest.useFakeTimers();
        const owner = createUser();
        const group = await createGroup({ owner, settings: stored ? { gif: false } : undefined });
        const requests = () => telegram.payloads("getChatAdministrators").length;
        telegram.fail("getChatAdministrators", REFUSED);
        const fallback = stored ? [owner.id] : [];

        expect(await adminIds(group)).toEqual(fallback);
        jest.advanceTimersByTime(MINUTE - 1000);
        expect(await adminIds(group)).toEqual(fallback);
        expect(requests()).toBe(1);

        jest.advanceTimersByTime(2000);
        expect(await adminIds(group)).toEqual([owner.id]);
        expect(requests()).toBe(2);
    });

    test("are an empty list when only bots are left, and the stored ones are not deleted", async () => {
        const former = createUser();
        const group = await createGroup({ admins: [former], settings: { gif: false } });
        telegram.removeMember(group.id, former.id);

        expect(await adminIds(group)).toEqual([]);
        expect(await adminIds(group)).toEqual([]);
        expect(telegram.payloads("getChatAdministrators")).toHaveLength(1);
        expect(storedAdminIds(group)).toEqual([former.id]);
    });

    test("include someone promoted in a chat that had no human admins", async () => {
        const promoted = createUser();
        const group = await createGroup({ settings: { gif: false } });
        expect(await adminIds(group)).toEqual([]);

        await sendUpdate({
            chat_member: {
                chat: group,
                from: createUser(),
                date: Math.floor(Date.now() / 1000),
                old_chat_member: member(promoted),
                new_chat_member: administrator(promoted) as never,
            },
        });

        expect(storedAdminIds(group)).toEqual([promoted.id]);
        expect(await adminIds(group)).toEqual([promoted.id]);
    });

    test("are given although saving them fails", async () => {
        const owner = createUser();
        const group = await createGroup({ owner, settings: { gif: false } });
        telegram.fail("getChat", { code: 400, description: "Bad Request: chat not found" });

        expect(await adminIds(group)).toEqual([owner.id]);
        expect(await adminIds(group)).toEqual([owner.id]);
        expect(telegram.payloads("getChatAdministrators")).toHaveLength(1);
    });

    test("no longer include the only admin after they lose the role", async () => {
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

        expect(storedAdminIds(group)).toEqual([]);
        expect(await adminIds(group)).toEqual([]);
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
                members: new Map(
                    [creator(owner), administrator(promoted)].map((admin) => [
                        admin.user.id,
                        admin,
                    ]),
                ),
                memberCount: 10,
            });
        promote();
        expect(await refreshChatAdmins(bot.api, id)).toBe(true);
        expect(await adminIds(group)).toEqual([owner.id, promoted.id]);

        telegram.removeMember(group.id, promoted.id);
        jest.advanceTimersByTime(MINUTE - 1000);
        expect(await refreshChatAdmins(bot.api, id)).toBe(false);
        expect(await adminIds(group)).toEqual([owner.id, promoted.id]);
        expect(await refreshChatAdmins(bot.api, BigInt(otherGroup.id))).toBe(true);

        jest.advanceTimersByTime(2000);
        expect(await refreshChatAdmins(bot.api, id)).toBe(true);
        expect(await adminIds(group)).toEqual([owner.id]);
        jest.advanceTimersByTime(1); // the same timer again, for the next test
    });

    test("keeps the old list when Telegram fails, and the failure also counts as the attempt of that minute", async () => {
        const owner = createUser();
        const group = await createGroup({ owner, settings: { gif: false } });
        await adminIds(group);
        telegram.fail("getChatAdministrators", REFUSED);

        expect(await refreshChatAdmins(bot.api, BigInt(group.id))).toBe(false);
        expect(await adminIds(group)).toEqual([owner.id]);
        expect(await refreshChatAdmins(bot.api, BigInt(group.id))).toBe(false);
    });
});

describe("changes of admins reported by Telegram", () => {
    const change = (group: IGroup, user: ReturnType<typeof createUser>, promoted: boolean) =>
        sendUpdate({
            chat_member: {
                chat: group,
                from: createUser(),
                date: Math.floor(Date.now() / 1000),
                old_chat_member: (promoted ? member(user) : administrator(user)) as never,
                new_chat_member: (promoted ? administrator(user) : member(user)) as never,
            },
        });
    const setMembers = (
        group: IGroup,
        ...admins: ReturnType<typeof creator | typeof administrator>[]
    ) =>
        telegram.addChat({
            info: group,
            members: new Map(admins.map((admin) => [admin.user.id, admin])),
            memberCount: 10,
        });

    test("do not leave the stored list cached when saving a promotion fails", async () => {
        const [owner, former, promoted] = [createUser(), createUser(), createUser()];
        const group = await createGroup({ owner, admins: [former], settings: { gif: false } });
        setMembers(group, creator(owner), administrator(promoted));
        telegram.fail("getChatAdministrators", REFUSED);
        telegram.fail("getChat", { code: 400, description: "Bad Request: chat not found" });

        await expect(change(group, promoted, true)).rejects.toThrow("chat not found");

        expect(await adminIds(group)).toEqual([owner.id, promoted.id]);
    });

    test("are all kept when two arrive at once", async () => {
        const [owner, first, second] = [createUser(), createUser(), createUser()];
        const group = await createGroup({
            owner,
            admins: [first, second],
            settings: { gif: false },
        });
        await adminIds(group);

        await Promise.all([change(group, first, false), change(group, second, false)]);

        expect(await adminIds(group)).toEqual([owner.id]);
    });

    test("are all kept when one arrives while the list is still being saved", async () => {
        const [owner, former, promoted] = [createUser(), createUser(), createUser()];
        const group = await createGroup({ owner, admins: [former], settings: { gif: false } });

        let demoted = false;
        bot.api.config.use(async (prev, method, payload, signal) => {
            if (method === "getChat" && !demoted) {
                demoted = true;
                await change(group, former, false);
            }
            return prev(method, payload, signal);
        });
        await change(group, promoted, true);

        expect(demoted).toBe(true);
        expect(await adminIds(group)).toEqual([owner.id, promoted.id]);
    });

    /** Runs `meanwhile` when the first write of `admin` to the database is about to start. */
    function duringSaveOf(admin: { id: number }, meanwhile: () => Promise<unknown>) {
        const save = dbAdmin.upsertAdminWithGroup;
        let ran = false;
        spyOn(dbAdmin, "upsertAdminWithGroup").mockImplementation(async (...args) => {
            if (!ran && args[0].id === BigInt(admin.id)) {
                ran = true;
                await meanwhile();
            }
            return save(...args);
        });
    }

    test("a demotion that arrives while the fetched list is being saved is not undone", async () => {
        const [owner, former] = [createUser(), createUser()];
        const group = await createGroup({ owner, admins: [former], settings: { gif: false } });
        duringSaveOf(former, () => change(group, former, false));

        await adminIds(group);

        expect(storedAdminIds(group)).toEqual([owner.id]);
        mock.restore();
    });

    test("rights taken while the fetched list is being saved stay taken", async () => {
        const [owner, admin] = [createUser(), createUser()];
        const group = await createGroup({ owner, admins: [admin], settings: { gif: false } });
        duringSaveOf(admin, () =>
            sendUpdate({
                chat_member: {
                    chat: group,
                    from: owner,
                    date: Math.floor(Date.now() / 1000),
                    old_chat_member: administrator(admin),
                    new_chat_member: administrator(admin, { can_restrict_members: false }),
                },
            }),
        );

        await adminIds(group);

        expect(db.links.get(`${admin.id}:${group.id}`)).toMatchObject({ has_moder_perm: false });
        mock.restore();
    });
});

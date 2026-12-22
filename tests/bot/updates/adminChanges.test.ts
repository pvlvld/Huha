import { describe, expect, test } from "bun:test";
import type { User } from "@grammyjs/types";
import {
    administrator,
    buttons,
    createGroup,
    createUser,
    creator,
    member,
    privateChat,
    sendMessage,
    telegram,
    type IGroup,
} from "../../support/bot";
import { db } from "../../support/fakePrisma";
import { BLOCKED_STICKER_SET, changeMember, kicked, left, sticker, wasDeleted } from "./content";

const SETTINGS = { cas_check: false, media_restrict_type: "off" } as const;

/** Admins may send blocked stickers, so this shows how the bot sees the person right now. */
const isTreatedAsAdmin = async (group: IGroup, user: User): Promise<boolean> =>
    !wasDeleted(await sendMessage({ chat: group, from: user, ...sticker(BLOCKED_STICKER_SET) }));

async function chatsInSettings(user: User): Promise<string[]> {
    await sendMessage({ chat: privateChat(user), from: user, text: "/settings" });
    return buttons(telegram.lastBotMessage(user.id)).flat();
}

const storedLink = (group: IGroup, user: User) => db.links.get(`${user.id}:${group.id}`);

describe("admins of a chat change", () => {
    test("a promoted member is an admin at once and finds the chat in the settings", async () => {
        const [owner, user] = [createUser(), createUser()];
        const group = await createGroup({ title: "Book club", owner, settings: SETTINGS });
        expect(await isTreatedAsAdmin(group, user)).toBe(false);

        await changeMember(group, owner, member(user), administrator(user));

        expect(await isTreatedAsAdmin(group, user)).toBe(true);
        expect(await chatsInSettings(user)).toContain("Book club");
    });

    test.each([
        ["demoted", member],
        ["removed", kicked],
        ["gone", left],
    ])("an admin who is %s loses the privileges and the chat in the settings", async (_, after) => {
        const [owner, admin] = [createUser(), createUser()];
        const group = await createGroup({
            title: "Book club",
            owner,
            admins: [admin],
            settings: SETTINGS,
        });
        expect(await isTreatedAsAdmin(group, admin)).toBe(true);

        await changeMember(group, owner, administrator(admin), after(admin));

        expect(await isTreatedAsAdmin(group, admin)).toBe(false);
        expect(await chatsInSettings(admin)).not.toContain("Book club");
        expect(await isTreatedAsAdmin(group, owner)).toBe(true);
    });

    test("an admin who loses the right to restrict members is stored without moderator rights", async () => {
        const [owner, admin] = [createUser(), createUser()];
        const group = await createGroup({ owner, admins: [admin], settings: SETTINGS });
        expect(await isTreatedAsAdmin(group, admin)).toBe(true);

        const reduced = administrator(admin, { can_restrict_members: false });
        await changeMember(group, owner, administrator(admin), reduced);

        expect(await isTreatedAsAdmin(group, admin)).toBe(false);
        expect(storedLink(group, admin)).toMatchObject({
            status: "administrator",
            has_moder_perm: false,
        });
    });

    test("a new owner is stored as the owner", async () => {
        const [owner, heir] = [createUser(), createUser()];
        const group = await createGroup({ owner, settings: SETTINGS });
        expect(await isTreatedAsAdmin(group, heir)).toBe(false);

        await changeMember(group, owner, member(heir), creator(heir));

        expect(await isTreatedAsAdmin(group, heir)).toBe(true);
        expect(storedLink(group, heir)).toMatchObject({ status: "creator", has_moder_perm: true });
    });

    test.each([
        ["owner", creator],
        ["admin", administrator],
    ])("a failure to store a new %s reaches the error handler of the bot", async (_, role) => {
        const [owner, user] = [createUser(), createUser()];
        const group = await createGroup({ owner, settings: SETTINGS });
        await isTreatedAsAdmin(group, user); // the bot now knows the admins
        telegram.fail("getChat", { code: 400, description: "Bad Request: chat not found" });

        await expect(changeMember(group, owner, member(user), role(user))).rejects.toThrow(
            "chat not found",
        );
    });

    test("an owner who leaves the chat stays its owner", async () => {
        const owner = createUser();
        const group = await createGroup({ title: "Book club", owner, settings: SETTINGS });
        expect(await isTreatedAsAdmin(group, owner)).toBe(true);

        await changeMember(group, owner, creator(owner), left(owner));

        expect(await isTreatedAsAdmin(group, owner)).toBe(true);
        expect(await chatsInSettings(owner)).toContain("Book club");
    });

    test("another bot that becomes an admin is not stored", async () => {
        const owner = createUser();
        const helperBot = createUser({ is_bot: true, first_name: "Helper" });
        const group = await createGroup({ owner, settings: SETTINGS });

        await changeMember(group, owner, member(helperBot), administrator(helperBot));

        expect(storedLink(group, helperBot)).toBeUndefined();
    });

    test("people who come and go without admin rights are not stored", async () => {
        const user = createUser();
        const group = await createGroup({ owner: createUser(), settings: SETTINGS });

        await changeMember(group, user, left(user), member(user));
        await changeMember(group, user, member(user), left(user));

        expect(storedLink(group, user)).toBeUndefined();
        expect(telegram.calls()).toEqual([]);
    });

    test("a demotion that is the first event after a restart removes the chat from their settings", async () => {
        const [owner, admin] = [createUser(), createUser()];
        const group = await createGroup({
            title: "Book club",
            owner,
            admins: [admin],
            settings: SETTINGS,
        });
        telegram.removeMember(group.id, admin.id);

        await changeMember(group, owner, administrator(admin), member(admin));

        expect(storedLink(group, admin)).toBeUndefined();
        expect(await chatsInSettings(admin)).not.toContain("Book club");
        expect(await isTreatedAsAdmin(group, admin)).toBe(false);
    });

    test("the only known admin loses the privileges after a demotion", async () => {
        const admin = createUser();
        const group = await createGroup({ admins: [admin], settings: SETTINGS });
        expect(await isTreatedAsAdmin(group, admin)).toBe(true);

        await changeMember(group, admin, administrator(admin), member(admin));

        expect(storedLink(group, admin)).toBeUndefined();
        expect(await isTreatedAsAdmin(group, admin)).toBe(false);
    });
});

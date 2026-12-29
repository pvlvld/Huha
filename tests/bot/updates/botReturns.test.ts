import { describe, expect, test } from "bun:test";
import {
    administrator,
    BOT_USER,
    botOwner,
    buttons,
    clickButton,
    createGroup,
    createUser,
    creator,
    type IGroup,
    member,
    privateChat,
    sendMessage,
    storedSettings,
    telegram,
} from "../../support/bot";
import { db } from "../../support/fakePrisma";
import { openMenu, alerts } from "../menus/menuHelpers";
import { changeMember, kicked, left } from "./content";

const SETTINGS = { cas_check: false, gif: false } as const;
const IN_CHAT = administrator(BOT_USER);
type IUser = ReturnType<typeof createUser>;

const byRole = (group: IGroup, from: IUser) =>
    changeMember(group, from, IN_CHAT, kicked(BOT_USER), "my_chat_member");
const byMessage = (group: IGroup, from: IUser) =>
    sendMessage({ chat: group, from, left_chat_member: BOT_USER });
const backByRole = (group: IGroup, from: IUser) =>
    changeMember(group, from, left(BOT_USER), IN_CHAT, "my_chat_member");
const backByMessage = (group: IGroup, from: IUser) =>
    sendMessage({ chat: group, from, new_chat_members: [BOT_USER] });

/** The admins stored for a chat. */
const linked = (group: IGroup) =>
    [...db.links.values()]
        .filter((link) => link.groupId === BigInt(group.id))
        .map((link) => Number(link.adminId))
        .sort();

async function listedChats(user: IUser): Promise<string[]> {
    await sendMessage({ chat: privateChat(user), from: user, text: "/settings" });
    return buttons(telegram.lastBotMessage(user.id)).flat();
}

const REMOVALS = [
    ["my_chat_member", [byRole]],
    ["left_chat_member", [byMessage]],
    ["my_chat_member first", [byRole, byMessage]],
    ["left_chat_member first", [byMessage, byRole]],
] as const;

describe("after the bot is removed", () => {
    test.each(REMOVALS)("(%s) the chat is gone from /settings", async (_, updates) => {
        const owner = createUser();
        const group = await createGroup({ title: "Book club", owner, settings: SETTINGS });
        await createGroup({ title: "Chess club", owner, settings: SETTINGS });
        expect(await listedChats(owner)).toContain("Book club");

        for (const update of updates) await update(group, owner);

        const chats = await listedChats(owner);
        expect(chats).toContain("Chess club");
        expect(chats).not.toContain("Book club");
        expect(await storedSettings(group)).toEqual(SETTINGS);
        expect(linked(group)).toEqual([]);
    });

    test("admins who have no other chat are not kept", async () => {
        const [owner, onlyHere] = [createUser(), createUser()];
        const group = await createGroup({ owner, admins: [onlyHere], settings: SETTINGS });
        await createGroup({ owner, settings: SETTINGS });

        await byRole(group, owner);

        expect(db.admins.has(BigInt(onlyHere.id))).toBe(false);
        expect(db.admins.has(BigInt(owner.id))).toBe(true);
    });

    test("a press in an open submenu is refused and changes nothing", async () => {
        const owner = createUser();
        const group = await createGroup({ title: "Book club", owner, settings: SETTINGS });
        const menu = await openMenu(owner, "Book club", "Спам і медіа");

        await byRole(group, owner);
        telegram.clearCalls();
        await clickButton(menu, "Видаляти ворожі гіфки", owner);

        expect(alerts()).toHaveLength(1);
        expect(await storedSettings(group)).toEqual(SETTINGS);
    });
});

describe("when the bot is back", () => {
    test.each([
        ["my_chat_member alone", [backByRole]],
        ["new_chat_members alone", [backByMessage]],
        ["my_chat_member first", [backByRole, backByMessage]],
        ["new_chat_members first", [backByMessage, backByRole]],
    ] as const)(
        "(%s) the current admins are saved once and the old settings apply",
        async (_, updates) => {
            const [owner, demoted, promoted] = [createUser(), createUser(), createUser()];
            const group = await createGroup({ owner, admins: [demoted], settings: SETTINGS });
            await byMessage(group, owner);
            for (const chatMember of [
                creator(owner),
                member(demoted),
                administrator(promoted),
                IN_CHAT,
            ]) {
                telegram.setMember(group.id, chatMember);
            }
            telegram.clearCalls();

            for (const update of updates) await update(group, botOwner);

            expect(linked(group)).toEqual([owner.id, promoted.id].sort());
            expect(await storedSettings(group)).toEqual(SETTINGS);
            expect(telegram.calls("getChatAdministrators")).toHaveLength(1);
        },
    );

    test("both updates at once save the admins once", async () => {
        const owner = createUser();
        const group = await createGroup({ owner, settings: SETTINGS });
        await byRole(group, owner);
        telegram.clearCalls();

        await Promise.all([backByRole(group, owner), backByMessage(group, owner)]);

        expect(linked(group)).toEqual([owner.id]);
        expect(telegram.calls("getChatAdministrators")).toHaveLength(1);
    });
});

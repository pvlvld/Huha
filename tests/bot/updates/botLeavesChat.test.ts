import { describe, expect, test } from "bun:test";
import {
    administrator,
    BOT_USER,
    botOwner,
    createGroup,
    createUser,
    sendMessage,
    storedSettings,
    telegram,
} from "../../support/bot";
import CACHE from "../../../src/modules/chats/cache";
import { db } from "../../support/fakePrisma";
import { BLOCKED_STICKER_SET, changeMember, kicked, sticker, wasDeleted } from "./content";

const SETTINGS = { cas_check: false, media_restrict_type: "off" } as const;

/** What Telegram answers once the bot is out of the chat. */
const forbidGroupRequests = () => {
    const error = {
        code: 403,
        description: "Forbidden: bot is not a member of the supergroup chat",
    };
    telegram.fail("getChatAdministrators", error, 100);
    telegram.fail("getChat", error, 100);
};

describe("the bot is removed from a chat", () => {
    test("the chat and its settings stay in the database", async () => {
        const owner = createUser();
        const group = await createGroup({ title: "Book club", owner, settings: SETTINGS });
        forbidGroupRequests();

        await changeMember(
            group,
            owner,
            administrator(BOT_USER),
            kicked(BOT_USER),
            "my_chat_member",
        );
        await sendMessage({ chat: group, from: owner, left_chat_member: BOT_USER });

        expect(await storedSettings(group)).toEqual(SETTINGS);
        expect([...db.admins.keys()]).toEqual([BigInt(owner.id)]);
    });

    test("the bot owner gets the chat id and the list of its admins", async () => {
        const owner = createUser({
            first_name: "Taras",
            last_name: "Example",
            username: "taras_example",
        });
        const admin = createUser({ first_name: "Iryna", username: "iryna_example" });
        const group = await createGroup({ owner, admins: [admin], settings: SETTINGS });

        await sendMessage({ chat: group, from: owner, left_chat_member: BOT_USER });

        const reports = telegram.payloads("sendMessage");
        expect(reports.map((report) => report.chat_id)).toEqual([botOwner.id]);
        expect(reports[0].text).toContain(String(group.id));
        expect(reports[0].text).toContain(`Taras Example\ntaras_example\n${owner.id}`);
        expect(reports[0].text).toContain(`Iryna\niryna_example\n${admin.id}`);
    });

    test("the admins are taken from the database when Telegram no longer gives them", async () => {
        const owner = createUser({ first_name: "Taras", username: "taras_example" });
        const group = await createGroup({ owner, settings: SETTINGS });
        forbidGroupRequests();

        await sendMessage({ chat: group, from: owner, left_chat_member: BOT_USER });

        expect(telegram.payloads("sendMessage")[0].text).toContain(
            `Taras\ntaras_example\n${owner.id}`,
        );
        expect(await storedSettings(group)).toEqual(SETTINGS);
    });

    test("when the bot comes back, the old settings apply, without former admins", async () => {
        const [owner, former] = [createUser(), createUser()];
        const group = await createGroup({
            owner,
            admins: [former],
            settings: { ...SETTINGS, ignore_admins: false },
        });
        const post = { chat: group, from: owner, ...sticker(BLOCKED_STICKER_SET) };
        expect(wasDeleted(await sendMessage(post))).toBe(true);

        await sendMessage({ chat: group, from: owner, left_chat_member: BOT_USER });
        telegram.removeMember(group.id, former.id);
        await sendMessage({ chat: group, from: owner, new_chat_members: [BOT_USER] });

        expect(wasDeleted(await sendMessage(post))).toBe(true);
        expect(await storedSettings(group)).toMatchObject({ ignore_admins: false });
        expect([...db.links.values()].map((link) => link.adminId)).toEqual([BigInt(owner.id)]);
    });

    test("when another member leaves, the chat stays", async () => {
        const member = createUser();
        const group = await createGroup({ owner: createUser(), settings: SETTINGS });

        await sendMessage({ chat: group, from: member, left_chat_member: member });

        expect(await storedSettings(group)).toEqual(SETTINGS);
        expect(telegram.calls("sendMessage")).toEqual([]);
    });

    // A large supergroup sends no left_chat_member, only the change of the bot's role.
    test.each([
        ["kicked", kicked(BOT_USER)],
        ["left", { status: "left", user: BOT_USER } as const],
    ])("a bot %s by a role change drops what it cached about the chat", async (_, gone) => {
        const owner = createUser();
        const group = await createGroup({ owner, settings: SETTINGS });
        await sendMessage({ chat: group, from: createUser(), text: "Добрий день" });
        CACHE.bot.permissions.set(group.id, { can_delete_messages: true });
        forbidGroupRequests();

        await changeMember(group, owner, administrator(BOT_USER), gone, "my_chat_member");

        expect(CACHE.bot.permissions.get(group.id)).toBeUndefined();
        expect(CACHE.chat.admins.has(group.id)).toBe(false);
        expect(await storedSettings(group)).toEqual(SETTINGS);
        expect(telegram.calls("sendMessage")).toEqual([]);
    });
});

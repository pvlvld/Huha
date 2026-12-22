import { describe, expect, test } from "bun:test";
import {
    administrator,
    BOT_USER,
    botOwner,
    buttons,
    createGroup,
    createUser,
    privateChat,
    sendMessage,
    storedSettings,
    telegram,
} from "../../support/bot";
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
    test("the chat is forgotten, together with admins who have no other chat", async () => {
        const [owner, busyAdmin] = [createUser(), createUser()];
        const group = await createGroup({
            title: "Book club",
            owner,
            admins: [busyAdmin],
            settings: SETTINGS,
        });
        const other = await createGroup({
            title: "Chess club",
            owner: busyAdmin,
            settings: SETTINGS,
        });

        await sendMessage({ chat: group, from: owner, left_chat_member: BOT_USER });

        expect(await storedSettings(group)).toBeUndefined();
        expect(await storedSettings(other)).toEqual(SETTINGS);
        expect([...db.admins.keys()]).toEqual([BigInt(busyAdmin.id)]);
        await sendMessage({ chat: privateChat(busyAdmin), from: busyAdmin, text: "/settings" });
        const menu = buttons(telegram.lastBotMessage(busyAdmin.id)).flat();
        expect(menu).toContain("Chess club");
        expect(menu).not.toContain("Book club");
    });

    test("the chat is forgotten even if the report to the bot owner cannot be delivered", async () => {
        const owner = createUser();
        const group = await createGroup({ owner, settings: SETTINGS });
        telegram.fail("sendMessage", {
            code: 403,
            description: "Forbidden: bot was blocked by the user",
        });

        await sendMessage({ chat: group, from: owner, left_chat_member: BOT_USER });

        expect(await storedSettings(group)).toBeUndefined();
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
        expect(await storedSettings(group)).toBeUndefined();
    });

    test("when the bot comes back, the chat starts with default settings", async () => {
        const [owner, member] = [createUser(), createUser()];
        const group = await createGroup({ owner, settings: { ...SETTINGS, ignore_admins: false } });
        const post = { chat: group, from: owner, ...sticker(BLOCKED_STICKER_SET) };
        expect(wasDeleted(await sendMessage(post))).toBe(true);

        await sendMessage({ chat: group, from: member, left_chat_member: BOT_USER });

        expect(wasDeleted(await sendMessage(post))).toBe(false);
    });

    test("when another member leaves, the chat stays", async () => {
        const member = createUser();
        const group = await createGroup({ owner: createUser(), settings: SETTINGS });

        await sendMessage({ chat: group, from: member, left_chat_member: member });

        expect(await storedSettings(group)).toEqual(SETTINGS);
        expect(telegram.calls("sendMessage")).toEqual([]);
    });

    // A bot kicked from a supergroup learns it from my_chat_member, and that update removes nothing. The chat
    // stays in the database and in the settings menu of its admins.
    test("a kick reported only as a role change leaves the chat in the database", async () => {
        const owner = createUser();
        const group = await createGroup({ owner, settings: SETTINGS });
        forbidGroupRequests();

        await changeMember(
            group,
            owner,
            administrator(BOT_USER),
            kicked(BOT_USER),
            "my_chat_member",
        );

        expect(await storedSettings(group)).toEqual(SETTINGS);
        expect(telegram.calls("sendMessage")).toEqual([]);
    });
});

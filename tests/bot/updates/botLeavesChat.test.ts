import { describe, expect, test } from "bun:test";
import {
    administrator,
    BOT_USER,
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
import { collectLog } from "../../support/logs";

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

    test("one line is logged, and nothing is sent", async () => {
        const logged = collectLog("log");
        const owner = createUser();
        const group = await createGroup({ owner, settings: SETTINGS });

        await sendMessage({ chat: group, from: owner, left_chat_member: BOT_USER });

        expect(logged()).toContain(`Left chat ${group.id}`);
        expect(telegram.calls("sendMessage")).toEqual([]);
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

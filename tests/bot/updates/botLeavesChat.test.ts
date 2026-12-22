import { describe, expect, test } from "bun:test";
import {
    administrator,
    BOT_USER,
    createGroup,
    createUser,
    sendMessage,
    storedSettings,
    telegram,
} from "../../support/bot";
import CACHE from "../../../src/modules/chats/cache";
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
    test("the chat and its settings stay in the database, its admins do not", async () => {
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
        expect([...db.admins.keys()]).toEqual([]);
    });

    test("one line is logged, and nothing is sent", async () => {
        const logged = collectLog("log");
        const group = await createGroup({ owner: createUser(), settings: SETTINGS });

        await sendMessage({ chat: group, from: createUser(), left_chat_member: BOT_USER });

        expect(logged()).toContain(`Left chat ${group.id}`);
        expect(telegram.calls("sendMessage")).toEqual([]);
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

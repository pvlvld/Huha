import { describe, expect, jest, test } from "bun:test";
import {} from "../../../src/modules/moderation/slow-mode.service";
import {
    bot,
    createGroup,
    createUser,
    sendMessage,
    settle,
    storedSettings,
    telegram,
    type IGroup,
} from "../../support/bot";
import { breakDatabase, db } from "../../support/fakePrisma";
import {
    formatChat,
    getChatSettings,
    getChatSettingsParam,
    isBooleanKey,
    setChatSettings,
    toggleSetting,
    updateChatSettingsParam,
} from "../../../src/modules/chat-settings/chat-settings.service";

const idOf = (group: IGroup) => BigInt(group.id);
const storedRow = (group: IGroup) => db.groups.get(idOf(group));

function storeRawSettings(group: IGroup, settings: string): void {
    db.groups.set(idOf(group), {
        id: idOf(group),
        name: "Test group",
        username: null,
        settings,
        member_count: 10,
    });
}

describe("reading settings", () => {
    test("a new chat gets the defaults and is stored with its admins", async () => {
        const owner = createUser();
        const group = await createGroup({
            title: "Book club",
            username: "book_club",
            owner,
            memberCount: 25,
        });

        expect(await getChatSettings(bot.api, idOf(group))).toMatchObject({
            ru_remove: true,
            gif: true,
            slow_mode: false,
        });
        await settle();

        expect(storedRow(group)).toEqual({
            id: idOf(group),
            name: "Book club",
            username: "book_club",
            settings: "{}",
            member_count: 25,
        });
        expect([...db.links.values()]).toMatchObject([
            { adminId: BigInt(owner.id), status: "creator" },
        ]);
    });

    test("stored settings override the defaults, and the rest stay default", async () => {
        const group = await createGroup({ settings: { ru_threshold: 5, gif: false } });

        expect(await getChatSettings(bot.api, idOf(group))).toMatchObject({
            ru_threshold: 5,
            gif: false,
            stickers: true,
        });
        expect(await getChatSettingsParam(bot.api, idOf(group), "ru_threshold")).toBe(5);
    });

    test("settings are kept in memory after the first read", async () => {
        const group = await createGroup({ settings: { gif: false } });
        await getChatSettings(bot.api, idOf(group));
        breakDatabase();

        expect(await getChatSettings(bot.api, idOf(group))).toMatchObject({ gif: false });
    });

    test.each([
        ["broken JSON", '{"gif":false', true],
        ["an unknown setting", '{"gif":false,"removed_setting":true}', false],
        ["a value of the wrong type", '{"gif":false,"ru_threshold":"5"}', false],
        ["a list replaced by something else", '{"gif":false,"reply_msg":null}', false],
    ])(
        "a row with %s keeps its valid settings and is not overwritten",
        async (_problem, settings, gif) => {
            const group = await createGroup({ owner: createUser() });
            storeRawSettings(group, settings);

            const read = await getChatSettings(bot.api, idOf(group));
            expect(read).toMatchObject({ gif, ru_threshold: 1 });
            expect(read).not.toHaveProperty("removed_setting");
            expect(Array.isArray(read.reply_msg)).toBe(true);
            await settle();

            expect(storedRow(group)?.settings).toBe(settings);
        },
    );

    test("a stored chat without any changed settings is not treated as new", async () => {
        const group = await createGroup({ owner: createUser(), settings: {} });

        await getChatSettings(bot.api, idOf(group));
        await settle();

        expect(telegram.payloads("getChat")).toEqual([]);
    });

    test("a failed database query leaves the saved settings alone", async () => {
        const group = await createGroup({
            owner: createUser(),
            settings: { gif: false, ru_threshold: 5 },
        });
        breakDatabase(undefined, 1);

        await expect(getChatSettings(bot.api, idOf(group))).rejects.toThrow(
            "Test database is down",
        );
        await settle();

        expect(await storedSettings(group)).toEqual({ gif: false, ru_threshold: 5 });
        // Nor are the defaults cached for the chat.
        expect(await getChatSettings(bot.api, idOf(group))).toMatchObject({
            gif: false,
            ru_threshold: 5,
        });
    });

    test("a change made while the database fails is refused, not applied to the defaults", async () => {
        const group = await createGroup({
            owner: createUser(),
            settings: { gif: false, ru_threshold: 5 },
        });
        breakDatabase(undefined, 1);

        await expect(toggleSetting(bot.api, idOf(group), "stickers")).rejects.toThrow(
            "Test database is down",
        );
        await settle();

        expect(await storedSettings(group)).toEqual({ gif: false, ru_threshold: 5 });
    });

    test("a message is checked with the defaults while the database fails, and nothing is saved", async () => {
        const group = await createGroup({
            owner: createUser(),
            settings: { cas_check: false, ru_threshold: 5 },
        });
        const from = createUser();
        breakDatabase(undefined, 1);

        const first = await sendMessage({ chat: group, from, text: "это ты" });
        const second = await sendMessage({ chat: group, from, text: "это ты" });

        const deleted = telegram.payloads("deleteMessage").map((payload) => payload.message_id);
        expect(deleted).toEqual([first.message_id]);
        expect(deleted).not.toContain(second.message_id);
        expect(await storedSettings(group)).toEqual({ cas_check: false, ru_threshold: 5 });
    });

    test("a chat Telegram does not know gets the defaults, and is asked about once a minute", async () => {
        jest.useFakeTimers();
        const id = -1_009_999_999_999n;
        const requests = () => telegram.payloads("getChat").length;

        expect(await getChatSettings(bot.api, id)).toMatchObject({ gif: true });
        expect(await getChatSettings(bot.api, id)).toMatchObject({ gif: true });
        expect(requests()).toBe(1);

        jest.advanceTimersByTime(61_000);
        await getChatSettings(bot.api, id);
        await settle();
        expect(requests()).toBe(2);
        expect(db.groups.has(id)).toBe(false);
    });

    test("changing the returned object does not change the settings of the chat", async () => {
        const custom = await createGroup({ settings: { gif: false, reply_msg: ["Привіт"] } });
        const settings = await getChatSettings(bot.api, idOf(custom));
        expect(() => Object.assign(settings, { gif: true })).toThrow(TypeError);
        expect(() => (settings.reply_msg as string[]).push("Бувай")).toThrow(TypeError);

        expect(await getChatSettings(bot.api, idOf(custom))).toMatchObject({
            gif: false,
            reply_msg: ["Привіт"],
        });
    });

    test("chats with default replies do not share the list", async () => {
        const [first, second] = [
            await createGroup({ settings: { gif: false } }),
            await createGroup(),
        ];
        const before = (await getChatSettings(bot.api, idOf(first))).reply_msg.length;

        for (const chat of [first, second]) {
            const list = (await getChatSettings(bot.api, idOf(chat))).reply_msg as string[];
            expect(() => list.push("Тільки для одного чату")).toThrow(TypeError);
        }

        expect((await getChatSettings(bot.api, idOf(first))).reply_msg).toHaveLength(before);
        expect((await getChatSettings(bot.api, idOf(second))).reply_msg).toHaveLength(before);
    });
});

describe("changing settings", () => {
    test("only values that differ from the defaults are stored", async () => {
        const group = await createGroup({ settings: { gif: false, ru_threshold: 5 } });

        await updateChatSettingsParam(bot.api, idOf(group), { gif: true, stickers: false });
        await settle();

        expect(await getChatSettings(bot.api, idOf(group))).toMatchObject({
            gif: true,
            stickers: false,
            ru_threshold: 5,
        });
        // Lists are stored even when they equal the default.
        expect(await storedSettings(group)).toEqual({
            stickers: false,
            ru_threshold: 5,
            reply_msg: [expect.any(String)],
        });
    });

    test("a toggle returns the new value, and a second one restores the first", async () => {
        const group = await createGroup({ settings: { ru_threshold: 5 } });

        expect(await toggleSetting(bot.api, idOf(group), "gif")).toBe(false);
        expect(await getChatSettingsParam(bot.api, idOf(group), "gif")).toBe(false);
        await settle();
        expect(await storedSettings(group)).toMatchObject({ gif: false });

        expect(await toggleSetting(bot.api, idOf(group), "gif")).toBe(true);
        await settle();
        expect(await storedSettings(group)).not.toHaveProperty("gif");
    });

    test("nothing changes when Telegram does not return the chat", async () => {
        const group = await createGroup({ settings: { ru_threshold: 5 } });
        await getChatSettings(bot.api, idOf(group));
        telegram.fail("getChat", { code: 400, description: "Bad Request: chat not found" });

        await expect(toggleSetting(bot.api, idOf(group), "gif")).rejects.toThrow("chat not found");
        await settle();

        expect(await getChatSettings(bot.api, idOf(group))).toMatchObject({ gif: true });
        expect(await storedSettings(group)).toEqual({ ru_threshold: 5 });
    });

    test.each([
        ["a stored chat", { ru_threshold: 5 }],
        ["a new chat", undefined],
    ])("two changes made at the same moment both survive in %s", async (_, settings) => {
        const group = await createGroup({ owner: createUser(), settings });
        const id = idOf(group);

        await Promise.all([
            toggleSetting(bot.api, id, "gif"),
            updateChatSettingsParam(bot.api, id, { stickers: false }),
        ]);
        await settle();

        expect(await getChatSettings(bot.api, id)).toMatchObject({ gif: false, stickers: false });
        expect(await storedSettings(group)).toMatchObject({ gif: false, stickers: false });
    });

    test("the stored member count is kept when Telegram does not give it", async () => {
        const group = await createGroup({ settings: { ru_threshold: 5 }, memberCount: 25 });
        telegram.fail(
            "getChatMemberCount",
            { code: 400, description: "Bad Request: chat not found" },
            10,
        );

        await updateChatSettingsParam(bot.api, idOf(group), { gif: false });
        await settle();

        expect(storedRow(group)?.member_count).toBe(25);
    });
});

describe("telling the owner about a change", () => {
    test("the owner learns who changed the settings of which chat", async () => {
        const owner = createUser();
        const admin = createUser({ first_name: "Taras", last_name: "Koval" });
        const group = await createGroup({
            title: "Book club",
            owner,
            admins: [admin],
            settings: { ru_threshold: 5 },
        });

        await updateChatSettingsParam(bot.api, idOf(group), { gif: false }, BigInt(admin.id));
        await settle();

        const [message, ...rest] = telegram.payloads("sendMessage");
        expect(rest).toEqual([]);
        expect(message).toMatchObject({
            chat_id: owner.id,
            parse_mode: "HTML",
            disable_notification: true,
        });
        expect(message.text).toContain(
            `<a href="tg://user?id=${admin.id}">Taras Koval</a> змінив налаштування чату Book club`,
        );
        expect(message.text).toContain("\ngif: false");
    });

    test.each([
        ["put back to its default", { gif: true }, "gif: true"],
        ["a list of texts", { reply_msg: ["Привіт"] }, "reply_msg: Привіт"],
    ])("the message names a setting that is %s", async (_, change, line) => {
        const group = await createGroup({
            owner: createUser(),
            settings: { gif: false, ru_threshold: 5 },
        });

        await updateChatSettingsParam(bot.api, idOf(group), change, 1n);
        await settle();

        expect(telegram.payloads("sendMessage")[0].text).toContain(`\n${line}\n`);
    });

    test("nothing is sent when nothing changes", async () => {
        const group = await createGroup({ owner: createUser(), settings: { ru_threshold: 5 } });

        await updateChatSettingsParam(
            bot.api,
            idOf(group),
            { ru_threshold: 5, reply_msg: (await getChatSettings(bot.api, idOf(group))).reply_msg },
            1n,
        );
        await settle();

        expect(telegram.payloads("sendMessage")).toEqual([]);
    });

    test("names and values are escaped for HTML", async () => {
        const owner = createUser();
        const admin = createUser({ first_name: "<Taras>" });
        const group = await createGroup({
            title: "Cats & <dogs>",
            owner,
            admins: [admin],
            settings: { gif: false },
        });

        await updateChatSettingsParam(bot.api, idOf(group), { stickers: false }, BigInt(admin.id));
        await settle();

        await updateChatSettingsParam(
            bot.api,
            idOf(group),
            { reply_msg: ["a < b"] },
            BigInt(admin.id),
        );
        await settle();

        const [first, second] = telegram.payloads("sendMessage").map((payload) => payload.text);
        expect(first).toContain(
            ">&lt;Taras&gt;</a> змінив налаштування чату Cats &amp; &lt;dogs&gt;",
        );
        expect(second).toContain("\nreply_msg: a &lt; b\n");
    });

    test("someone who is not in the list of admins is called just an admin", async () => {
        const group = await createGroup({ owner: createUser(), settings: { ru_threshold: 5 } });

        await updateChatSettingsParam(bot.api, idOf(group), { gif: false }, 1n);
        await settle();

        expect(telegram.payloads("sendMessage")[0].text).toContain(">Адмін</a>");
    });

    test("no message is sent about the owner's own changes, those of the bot, or in a chat without an owner", async () => {
        const [owner, admin] = [createUser(), createUser()];
        const owned = await createGroup({ owner, settings: { ru_threshold: 5 } });
        const ownerless = await createGroup({ admins: [admin], settings: { ru_threshold: 5 } });

        await updateChatSettingsParam(bot.api, idOf(owned), { gif: false }, BigInt(owner.id));
        await updateChatSettingsParam(bot.api, idOf(owned), { stickers: false });
        await updateChatSettingsParam(bot.api, idOf(ownerless), { gif: false }, BigInt(admin.id));
        await settle();

        expect(telegram.payloads("sendMessage")).toEqual([]);
    });

    test("the change is saved even if the owner has blocked the bot", async () => {
        const admin = createUser();
        const group = await createGroup({
            owner: createUser(),
            admins: [admin],
            settings: { ru_threshold: 5 },
        });
        telegram.fail("sendMessage", {
            code: 403,
            description: "Forbidden: bot was blocked by the user",
        });

        await setChatSettings(
            bot.api,
            await formatChat(bot.api, group),
            { gif: false },
            BigInt(admin.id),
        );
        await settle();

        expect(await storedSettings(group)).toEqual({ gif: false });
    });
});

test("a chat without a title or a username is described with dashes", async () => {
    const group = await createGroup({ title: "Book club" });

    expect(await formatChat(bot.api, group)).toMatchObject({
        id: idOf(group),
        name: "Book club",
        username: "-",
    });
    expect(
        await formatChat(bot.api, { id: createUser().id, type: "private", first_name: "Olena" }),
    ).toMatchObject({
        name: "-",
        username: "-",
        member_count: 2,
    });
});

test("only settings that are on or off can be toggled", () => {
    const keys = [
        "gif",
        "slow_mode",
        "ru_threshold",
        "ru_restrict_type",
        "reply_msg",
        "unknown",
        "toString",
    ];

    expect(keys.filter((key) => isBooleanKey(key as never))).toEqual(["gif", "slow_mode"]);
});

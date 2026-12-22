import { describe, expect, test } from "bun:test";
import {
    botOwner,
    buttons,
    createGroup,
    createUser,
    privateChat,
    sendMessage,
    storedSettings,
    telegram,
} from "../../support/bot";
import { stubHttp } from "../../support/network";
import { actions, deletedIds, existingMessage, textsTo } from "./helpers";
import { collectReports } from "../../support/logs";

const newGroup = () => createGroup({ settings: { cas_check: false } });

describe("/settings and /start", () => {
    test.each(["/settings", "/start"])("%s opens the menu in a private chat", async (text) => {
        const user = createUser();
        await sendMessage({ chat: privateChat(user), from: user, text });

        const [message, ...rest] = telegram.payloads("sendMessage");
        expect(rest).toEqual([]);
        expect(message).toMatchObject({ chat_id: user.id, text: "🇺🇦 Налаштування чатів." });
        expect(message.reply_markup.inline_keyboard.flat().length).toBeGreaterThan(0);
    });

    test.each(["/settings", "/start"])(
        "%s in a group sends any member to the private chat",
        async (text) => {
            const group = await newGroup();
            await sendMessage({ chat: group, from: createUser(), text });

            const [message, ...rest] = telegram.payloads("sendMessage");
            expect(rest).toEqual([]);
            expect(message.text).toStartWith("Налаштування доступні в [діалозі з ботом.]");
            expect(message.reply_markup.inline_keyboard).toEqual([
                [{ text: "Налаштування", url: "tg://resolve?domain=test_cleaner_bot" }],
            ]);
        },
    );

    test("a command addressed to this bot works, one for another bot does not", async () => {
        const group = await newGroup();
        await sendMessage({ chat: group, from: createUser(), text: "/settings@some_other_bot" });
        expect(actions()).toEqual([]);
        await sendMessage({ chat: group, from: createUser(), text: "/settings@test_cleaner_bot" });
        expect(actions()).toEqual(["sendMessage"]);
    });
});

describe("/start, /settings and /uatg with extra text in a group", () => {
    test.each([
        "/settings это ты",
        "/start это ты",
        "/start@test_cleaner_bot это ты",
        "/uatg это ты",
    ])("%p is checked for the language", async (text) => {
        const group = await newGroup();
        const message = await sendMessage({ chat: group, from: createUser(), text });
        expect(deletedIds()).toEqual([message.message_id]);
        expect(telegram.message(group.id, message.message_id)).toBeUndefined();
    });

    test.each(["/settings", "/start", "/uatg"])(
        "%s with extra text counts for slow mode",
        async (command) => {
            const group = await createGroup({
                settings: {
                    cas_check: false,
                    slow_mode: true,
                    slow_mode_minutes: 5,
                    slow_mode_notification: false,
                },
            });
            const from = createUser();
            await sendMessage({ chat: group, from, text: `${command} 1` });
            const second = await sendMessage({ chat: group, from, text: `${command} 1` });
            expect(deletedIds()).toEqual([second.message_id]);
        },
    );

    test.each(["/settings", "/start", "/uatg"])(
        "%s with extra text is checked in CAS",
        async (command) => {
            const group = await createGroup({ settings: { cas_check: true } });
            stubHttp("https://api.cas.chat/", () =>
                Response.json({ ok: true, result: { reasons: [1] } }),
            );
            const from = createUser();
            await sendMessage({ chat: group, from, text: `${command} hi` });
            expect(telegram.payloads("banChatMember")).toEqual([
                { chat_id: group.id, user_id: from.id },
            ]);
        },
    );

    test("a deep-link payload in a private chat still opens the menu", async () => {
        const user = createUser();
        await sendMessage({ chat: privateChat(user), from: user, text: "/start settings" });
        expect(textsTo(user)).toEqual(["🇺🇦 Налаштування чатів."]);
    });
});

test("the menu links are built from the bot's own username", async () => {
    const user = createUser();
    await sendMessage({ chat: privateChat(user), from: user, text: "/settings" });
    const urls = buttons(telegram.lastBotMessage(user.id)).flat();
    expect(urls).toContain("Додати бота в чат");
    const [message] = telegram.payloads("sendMessage");
    expect(JSON.stringify(message.reply_markup)).toContain("t.me/test_cleaner_bot?startgroup");
});

describe("/uatg", () => {
    test("any member sends the author of a message a link that switches Telegram to Ukrainian", async () => {
        const group = await newGroup();
        const original = existingMessage({ chat: group, from: createUser(), text: "hello" });

        const command = await sendMessage({
            chat: group,
            from: createUser(),
            text: "/uatg",
            reply_to_message: original,
        });

        expect(telegram.payloads("sendMessage")).toMatchObject([
            {
                chat_id: group.id,
                text: "Українізувати тг -> t.me/setlanguage/uk",
                reply_to_message_id: original.message_id,
            },
        ]);
        expect(deletedIds()).toEqual([command.message_id]);
    });

    test("without a reply the bot answers the command itself", async () => {
        const group = await newGroup();
        const command = await sendMessage({ chat: group, from: createUser(), text: "/uatg" });
        expect(telegram.payloads("sendMessage")).toMatchObject([
            { reply_to_message_id: command.message_id },
        ]);
    });

    // Any member can cause this in a chat where the bot has no right to delete messages.
    test("when the bot may not delete the command, it turns off the deletion of Russian messages", async () => {
        const group = await newGroup();
        telegram.fail("deleteMessage", {
            code: 400,
            description: "Bad Request: message can't be deleted",
        });
        await sendMessage({ chat: group, from: createUser(), text: "/uatg" });
        expect(await storedSettings(group)).toMatchObject({ ru_remove: false });
    });

    test("any other deletion error is logged and changes no settings", async () => {
        const reports = collectReports();
        const group = await newGroup();
        telegram.fail("deleteMessage", {
            code: 400,
            description: "Bad Request: message to delete not found",
        });
        await sendMessage({ chat: group, from: createUser(), text: "/uatg" });
        expect(reports()).toEqual([expect.stringContaining("message to delete not found")]);
        expect(textsTo(botOwner)).toEqual([]);
        expect(await storedSettings(group)).not.toHaveProperty("ru_remove");
    });
});

describe("!мова", () => {
    test("any member sees the interface language of the replied user", async () => {
        const group = await newGroup();
        const original = existingMessage({
            chat: group,
            from: createUser({ first_name: "Taras", language_code: "pl" }),
            text: "hello",
        });
        const from = createUser({ first_name: "Ivan", language_code: "uk" });
        await sendMessage({ chat: group, from, text: "!мова", reply_to_message: original });
        expect(textsTo(group)).toEqual([expect.stringMatching(/^Мова інтерфейсу Taras - pl\n/)]);
    });

    test("without a reply it shows the sender's own language", async () => {
        const group = await newGroup();
        const from = createUser({ first_name: "Ivan", language_code: "uk" });
        await sendMessage({ chat: group, from, text: "!МОВА" });
        expect(textsTo(group)).toEqual([expect.stringMatching(/^Мова інтерфейсу Ivan - uk\n/)]);
    });

    test.each(["!моваxyz это хорошо", "!мова это хорошо"])(
        "%p is not the command and is moderated",
        async (text) => {
            const group = await newGroup();
            const message = await sendMessage({ chat: group, from: createUser(), text });
            expect(textsTo(group).join()).not.toContain("Мова інтерфейсу");
            expect(telegram.message(group.id, message.message_id)).toBeUndefined();
        },
    );

    test("the language is unknown when Telegram does not send it", async () => {
        const group = await newGroup();
        const original = existingMessage({
            chat: group,
            from: createUser({ first_name: "Taras" }),
            text: "hello",
        });
        await sendMessage({ chat: group, from: createUser(), text: "!мова" });
        await sendMessage({
            chat: group,
            from: createUser(),
            text: "!мова",
            reply_to_message: original,
        });
        expect(textsTo(group)).toEqual([
            expect.stringMatching(/^Мова інтерфейсу Olena - Невідома\./),
            expect.stringMatching(/^Мова інтерфейсу Taras - Невідома\./),
        ]);
    });
});

describe("/md", () => {
    const send = async (
        user: ReturnType<typeof createUser>,
        fields: { text?: string; caption?: string },
    ) => sendMessage({ chat: privateChat(user), from: user, ...fields });

    test("in a private chat the bot repeats the text with Markdown and names its author", async () => {
        const user = createUser({
            first_name: "Taras_1",
            last_name: "Test",
            username: "taras_test",
        });
        await send(user, { text: "/md *bold* text" });
        expect(telegram.payloads("sendMessage")).toEqual([
            {
                chat_id: user.id,
                parse_mode: "Markdown",
                text:
                    `Повідомлення було згенеровано користувачем [Taras_1 Test](tg://user?id=${user.id})` +
                    ` (@taras\\_test)\n\n *bold* text`,
            },
        ]);
    });

    test("it works in the caption of a photo", async () => {
        const user = createUser();
        await send(user, { caption: "/md *bold*" });
        expect(textsTo(user)).toEqual([expect.stringMatching(/\*bold\*$/)]);
    });

    test("an author without a username is linked by id", async () => {
        const user = createUser();
        await send(user, { text: "/md text" });
        expect(textsTo(user)).toEqual([
            expect.stringContaining(`[Olena](tg://user?id=${user.id}) (@-)`),
        ]);
    });

    test("when Telegram rejects the markup, the user is told so", async () => {
        const user = createUser();
        telegram.fail("sendMessage", {
            code: 400,
            description: "Bad Request: can't parse entities",
        });
        await send(user, { text: "/md *broken" });
        expect(textsTo(user)).toHaveLength(2);
        expect(textsTo(user)[1]).toStartWith("Не вдалося надіслати повідомлення.");
    });

    test("in a group it does nothing", async () => {
        const group = await newGroup();
        await sendMessage({ chat: group, from: createUser(), text: "/md *bold*" });
        expect(actions()).toEqual([]);
    });
});

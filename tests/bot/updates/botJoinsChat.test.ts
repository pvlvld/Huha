import { describe, expect, jest, test } from "bun:test";
import {
    BOT_USER,
    botOwner,
    buttons,
    createGroup,
    createMessage,
    createUser,
    privateChat,
    sendMessage,
    sendUpdate,
    settle,
    storedSettings,
    telegram,
    type IGroup,
} from "../../support/bot";

/** Messages the bot sent to one chat. */
const textsTo = (chatId: number): string[] =>
    telegram
        .payloads("sendMessage")
        .filter((call) => call.chat_id === chatId)
        .map((call) => call.text);

async function addBot(group: IGroup, from = createUser()) {
    await sendMessage({ chat: group, from, new_chat_members: [BOT_USER] });
}

async function waitForReport() {
    telegram.clearCalls();
    jest.advanceTimersByTime(10_000);
    await settle();
}

describe("the bot is added to a chat", () => {
    test("it greets the chat and explains where the settings are", async () => {
        jest.useFakeTimers();
        const group = await createGroup({ owner: createUser() });

        await addBot(group);

        const [greeting, help, ...rest] = textsTo(group.id);
        expect(greeting).toBe("Слава Україні!");
        expect(help).toContain("(tg://resolve?domain=test_cleaner_bot)");
        expect(rest).toEqual([]);
    });

    test("the chat and its human admins are stored", async () => {
        jest.useFakeTimers();
        const [owner, admin] = [createUser(), createUser()];
        const group = await createGroup({ title: "Book club", owner, admins: [admin] });

        await addBot(group);
        expect(await storedSettings(group)).toBeDefined();

        for (const person of [owner, admin]) {
            await sendMessage({ chat: privateChat(person), from: person, text: "/settings" });
            expect(buttons(telegram.lastBotMessage(person.id)).flat()).toContain("Book club");
        }
    });

    test("when somebody else joins, there is no greeting and no report", async () => {
        jest.useFakeTimers();
        const group = await createGroup({ owner: createUser(), settings: { cas_check: false } });
        const newcomer = createUser();

        await sendMessage({ chat: group, from: newcomer, new_chat_members: [newcomer] });
        jest.advanceTimersByTime(10_000);
        await settle();

        expect(telegram.calls("sendMessage")).toEqual([]);
    });

    test("if the greeting cannot be sent, the chat is still stored and the bot owner hears about it", async () => {
        jest.useFakeTimers();
        const group = await createGroup({ owner: createUser() });
        telegram.fail(
            "sendMessage",
            { code: 400, description: "Bad Request: not enough rights to send text messages" },
            2,
        );

        await addBot(group);
        expect(await storedSettings(group)).toBeDefined();
        await waitForReport();

        expect(textsTo(botOwner.id)).toHaveLength(1);
    });
});

describe("ten seconds after the bot is added", () => {
    test("the bot owner gets a report about the chat, not earlier", async () => {
        jest.useFakeTimers();
        const owner = createUser({ first_name: "Taras", username: "taras_example" });
        const group = await createGroup({
            title: "Book_club",
            username: "book_club_example",
            owner,
        });
        await addBot(group);
        telegram.clearCalls();

        jest.advanceTimersByTime(9_999);
        await settle();
        expect(telegram.calls("sendMessage")).toEqual([]);
        jest.advanceTimersByTime(1);
        await settle();

        const reports = telegram.payloads("sendMessage");
        expect(reports).toHaveLength(1);
        expect(reports[0]).toMatchObject({ chat_id: botOwner.id, parse_mode: "Markdown" });
        // Underscores are escaped, otherwise Telegram would reject the Markdown.
        for (const part of [
            "Book\\_club",
            "@book\\_club\\_example",
            String(group.id),
            `[Taras](tg://user?id=${owner.id})`,
            "@taras\\_example",
            "Status: administrator",
            "Can delMsg: true",
        ]) {
            expect(reports[0].text).toContain(part);
        }
    });

    test("a chat where the bot is not an admin is asked for admin rights", async () => {
        jest.useFakeTimers();
        const group = await createGroup({ owner: createUser(), botRights: false });
        await addBot(group);

        await waitForReport();

        expect(textsTo(group.id)).toEqual([
            expect.stringContaining("боту потрібні права адміністратора"),
        ]);
        expect(textsTo(botOwner.id)).toEqual([expect.stringContaining("Status: member")]);
    });

    test("a chat where the bot may not delete messages is asked for that right", async () => {
        jest.useFakeTimers();
        const group = await createGroup({
            owner: createUser(),
            botRights: { can_delete_messages: false },
        });
        await addBot(group);

        await waitForReport();

        expect(textsTo(group.id)).toEqual(["Боту потрібні права на видалення повідомлень."]);
        expect(textsTo(botOwner.id)).toEqual([expect.stringContaining("Can delMsg: false")]);
    });

    test.each([
        ["admin rights", false],
        ["the right to delete", { can_delete_messages: false }],
    ] as const)(
        "the report is sent even if the request for %s cannot be delivered",
        async (_, botRights) => {
            jest.useFakeTimers();
            const group = await createGroup({ owner: createUser(), botRights });
            await addBot(group);
            telegram.fail("sendMessage", {
                code: 403,
                description: "Forbidden: bot is not a member of the chat",
            });

            await waitForReport();

            expect(textsTo(group.id)).toHaveLength(1);
            expect(textsTo(botOwner.id)).toHaveLength(1);
        },
    );

    test("a private chat without a visible owner is reported with dashes", async () => {
        jest.useFakeTimers();
        const group = await createGroup({ admins: [createUser()] });
        await addBot(group);

        await waitForReport();

        const [report] = textsTo(botOwner.id);
        expect(report).not.toContain("undefined");
        expect(report).toMatch(/Title: .*\n\s*@-\n/);
        expect(report).toMatch(/Name: -\n\s*Tag: @-\n/);
    });

    test("a basic group is reported without a username", async () => {
        jest.useFakeTimers();
        const group = await createGroup({ title: "Neighbours", owner: createUser() });
        const message = createMessage({
            chat: group,
            from: createUser(),
            new_chat_members: [BOT_USER],
        });
        await sendUpdate({
            message: {
                ...message,
                chat: { id: group.id, type: "group", title: "Neighbours" },
            } as never,
        });

        await waitForReport();

        expect(textsTo(botOwner.id)[0]).toMatch(/Title: Neighbours\n\s*@-\n/);
    });
});

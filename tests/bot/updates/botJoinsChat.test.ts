import { describe, expect, jest, test } from "bun:test";
import {
    BOT_USER,
    botOwner,
    buttons,
    createGroup,
    createUser,
    privateChat,
    sendMessage,
    settle,
    storedSettings,
    telegram,
    type IGroup,
} from "../../support/bot";
import { collectLog } from "../../support/logs";

/** Messages the bot sent to one chat. */
const textsTo = (chatId: number): string[] =>
    telegram
        .payloads("sendMessage")
        .filter((call) => call.chat_id === chatId)
        .map((call) => call.text);

async function addBot(group: IGroup, from = createUser()) {
    await sendMessage({ chat: group, from, new_chat_members: [BOT_USER] });
}

async function waitForRightsCheck() {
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

    test("if the greeting cannot be sent, the chat is still stored and the bot owner is sent nothing", async () => {
        jest.useFakeTimers();
        const group = await createGroup({ owner: createUser() });
        telegram.fail(
            "sendMessage",
            { code: 400, description: "Bad Request: not enough rights to send text messages" },
            2,
        );

        await addBot(group);
        expect(await storedSettings(group)).toBeDefined();
        await waitForRightsCheck();

        expect(textsTo(botOwner.id)).toEqual([]);
    });
});

describe("ten seconds after the bot is added", () => {
    test("the missing rights are checked, not earlier", async () => {
        jest.useFakeTimers();
        const group = await createGroup({ owner: createUser(), botRights: false });
        await addBot(group);
        telegram.clearCalls();

        jest.advanceTimersByTime(9_999);
        await settle();
        expect(telegram.calls("sendMessage")).toEqual([]);
        jest.advanceTimersByTime(1);
        await settle();

        expect(textsTo(group.id)).toHaveLength(1);
    });

    test("one line is logged about joining, and the bot owner is sent nothing", async () => {
        jest.useFakeTimers();
        const logged = collectLog("log");
        const group = await createGroup({ owner: createUser() });

        await addBot(group);
        await waitForRightsCheck();

        expect(logged()).toContain(`Joined chat ${group.id}`);
        expect(telegram.calls("sendMessage")).toEqual([]);
    });

    test("a chat where the bot is not an admin is asked for admin rights", async () => {
        jest.useFakeTimers();
        const group = await createGroup({ owner: createUser(), botRights: false });
        await addBot(group);

        await waitForRightsCheck();

        expect(textsTo(group.id)).toEqual([
            expect.stringContaining("боту потрібні права адміністратора"),
        ]);
        expect(textsTo(botOwner.id)).toEqual([]);
    });

    test("a chat where the bot may not delete messages is asked for that right", async () => {
        jest.useFakeTimers();
        const group = await createGroup({
            owner: createUser(),
            botRights: { can_delete_messages: false },
        });
        await addBot(group);

        await waitForRightsCheck();

        expect(textsTo(group.id)).toEqual(["Боту потрібні права на видалення повідомлень."]);
        expect(textsTo(botOwner.id)).toEqual([]);
    });
});

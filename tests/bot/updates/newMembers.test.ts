import { afterEach, describe, expect, test } from "bun:test";
import type { User } from "@grammyjs/types";
import { CHAT_WELCOME_MESSAGES } from "../../../src/consts/chatWelcomeMesages";
import { createGroup, createUser, sendMessage, telegram, type IGroup } from "../../support/bot";
import { stubHttp } from "../../support/network";
import { createCasListedPerson, wasDeleted } from "./content";

const SETTINGS = { cas_check: false };
const CAS_ON = { cas_check: true };

const join = (chat: IGroup, newcomers: User[], from = newcomers[0]) =>
    sendMessage({ chat, from, new_chat_members: newcomers });

const bannedUsers = () => telegram.payloads("banChatMember").map((call) => call.user_id);

describe("people join a chat", () => {
    test("an ordinary newcomer is left alone", async () => {
        const group = await createGroup({ owner: createUser(), settings: SETTINGS });

        await join(group, [createUser()]);

        expect(telegram.calls("sendMessage")).toEqual([]);
        expect(telegram.calls("deleteMessage")).toEqual([]);
        expect(telegram.calls("banChatMember")).toEqual([]);
    });

    test("when an admin adds somebody, the added person is checked, not the admin", async () => {
        const admin = createUser();
        const newcomer = createCasListedPerson();
        const group = await createGroup({ admins: [admin], settings: CAS_ON });

        await join(group, [newcomer], admin);

        expect(bannedUsers()).toEqual([newcomer.id]);
    });

    test("a newcomer listed in CAS is banned, and the chat is told why", async () => {
        const newcomer = createUser({ first_name: "Spammer" });
        const group = await createGroup({ owner: createUser(), settings: { cas_check: true } });
        stubHttp(`https://api.cas.chat/check?user_id=${newcomer.id}`, () =>
            Response.json({ ok: true, result: { reasons: [1], offenses: 1, messages: null, time_added: "" } }),
        );

        const message = await join(group, [newcomer]);

        expect(bannedUsers()).toEqual([newcomer.id]);
        expect(wasDeleted(message)).toBe(true);
        const [notice] = telegram.payloads("sendMessage");
        expect(notice.text).toContain("Spammer");
        expect(notice.text).toContain("CAS");
    });

    test("everybody added in one go is checked", async () => {
        const listed = createCasListedPerson();
        const group = await createGroup({ owner: createUser(), settings: CAS_ON });

        await join(group, [createUser(), listed, createUser()], createUser());

        expect(bannedUsers()).toEqual([listed.id]);
    });

    // BUG?: joining counts as a message, so with slow mode on, the first real message of a newcomer is deleted.
    test("in slow mode a newcomer has to wait before the first message", async () => {
        const newcomer = createUser();
        const group = await createGroup({
            owner: createUser(),
            settings: { ...SETTINGS, slow_mode: true, slow_mode_minutes: 5, slow_mode_notification: false },
        });

        await join(group, [newcomer]);
        const firstMessage = await sendMessage({ chat: group, from: newcomer, text: "Привіт" });

        expect(wasDeleted(firstMessage)).toBe(true);
    });
});

describe("chats with a welcome message", () => {
    const greeted: number[] = [];

    /** Welcome messages are a constant in the source, listed by chat id. */
    async function createGreetingGroup(text: string, settings = SETTINGS): Promise<IGroup> {
        const group = await createGroup({ owner: createUser(), settings });
        CHAT_WELCOME_MESSAGES[group.id] = text;
        greeted.push(group.id);
        return group;
    }

    afterEach(() => {
        for (const id of greeted.splice(0)) delete CHAT_WELCOME_MESSAGES[id];
    });

    test("a newcomer is greeted in reply to the join message", async () => {
        const group = await createGreetingGroup("Welcome! Read %POLINA_RULES%.");

        const message = await join(group, [createUser()]);

        const [greeting, ...rest] = telegram.payloads("sendMessage");
        expect(rest).toEqual([]);
        expect(greeting).toMatchObject({
            chat_id: group.id,
            reply_to_message_id: message.message_id,
            parse_mode: "HTML",
        });
        expect(greeting.text).toMatch(/^Welcome! Read <a href="https:\/\/t\.me\/.+">.+<\/a>\.$/);
    });

    test("the greeting links to the newcomer by name, also when somebody else added them", async () => {
        const newcomer = createUser({ first_name: "Taras", last_name: "Test" });
        const group = await createGreetingGroup("Hello, %NAME%!");

        await join(group, [newcomer], createUser({ first_name: "Adder" }));

        expect(telegram.payloads("sendMessage")[0].text).toBe(
            `Hello, <a href="tg://user?id=${newcomer.id}">Taras Test</a>!`,
        );
    });

    test("characters that mean something in HTML are escaped in the name", async () => {
        const newcomer = createUser({ first_name: "$<3 & co" });
        const group = await createGreetingGroup("Hello, %NAME%!");

        await join(group, [newcomer]);

        expect(telegram.payloads("sendMessage")[0].text).toContain(">$&lt;3 &amp; co</a>!");
    });

    test("the others are checked even when the greeting cannot be sent", async () => {
        const listed = createCasListedPerson();
        const group = await createGreetingGroup("Welcome!", CAS_ON);
        telegram.fail("sendMessage", { code: 400, description: "Bad Request: not enough rights" });

        await join(group, [createUser(), listed], createUser());

        expect(bannedUsers()).toEqual([listed.id]);
    });

    test("the greeting of a banned newcomer is removed again", async () => {
        const newcomer = createCasListedPerson();
        const group = await createGreetingGroup("Welcome!", CAS_ON);

        await join(group, [newcomer]);

        expect(bannedUsers()).toEqual([newcomer.id]);
        // Only the CAS notice stays.
        expect(telegram.calls("sendMessage")).toHaveLength(2);
        expect(telegram.lastBotMessage(group.id).text).toContain("CAS");
    });
});

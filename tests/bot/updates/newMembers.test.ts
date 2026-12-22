import { afterEach, describe, expect, test } from "bun:test";
import type { User } from "@grammyjs/types";
import { CHAT_WELCOME_MESSAGES } from "../../../src/consts/chatWelcomeMesages";
import { createGroup, createUser, sendMessage, telegram, type IGroup } from "../../support/bot";
import { stubHttp } from "../../support/network";
import { createBannedPerson, wasDeleted } from "./content";

const SETTINGS = { cas_check: false };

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

    test("a newcomer with a blocked name is banned and the join message is deleted", async () => {
        const newcomer = createBannedPerson();
        const group = await createGroup({ owner: createUser(), settings: SETTINGS });

        const message = await join(group, [newcomer]);

        expect(telegram.payloads("banChatMember")).toEqual([{ chat_id: group.id, user_id: newcomer.id }]);
        expect(wasDeleted(message)).toBe(true);
    });

    test("when an admin adds somebody, the added person is checked, not the admin", async () => {
        const admin = createUser();
        const newcomer = createBannedPerson();
        const group = await createGroup({ admins: [admin], settings: SETTINGS });

        await join(group, [newcomer], admin);

        expect(bannedUsers()).toEqual([newcomer.id]);
    });

    test("a newcomer listed in CAS is banned, and the chat is told why", async () => {
        const newcomer = createUser({ first_name: "Spammer" });
        const group = await createGroup({ owner: createUser(), settings: { cas_check: true } });
        stubHttp(`https://api.cas.chat/check?user_id=${newcomer.id}`, () =>
            Response.json({ ok: true, result: { reasons: [1], offenses: 1, messages: null, time_added: "" } }),
        );

        await join(group, [newcomer]);

        expect(bannedUsers()).toEqual([newcomer.id]);
        const [notice] = telegram.payloads("sendMessage");
        expect(notice.text).toContain("Spammer");
        expect(notice.text).toContain("CAS");
    });

    // BUG?: when several people are added at once, only the first of them is checked.
    test("the second person added in one go is not checked", async () => {
        const group = await createGroup({ owner: createUser(), settings: SETTINGS });

        await join(group, [createUser(), createBannedPerson()], createUser());

        expect(telegram.calls("banChatMember")).toEqual([]);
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
    async function createGreetingGroup(text: string): Promise<IGroup> {
        const group = await createGroup({ owner: createUser(), settings: SETTINGS });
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
            parse_mode: "Markdown",
        });
        expect(greeting.text).toMatch(/^Welcome! Read \[.+\]\(https:\/\/t\.me\/.+\)\.$/);
    });

    // BUG?: the full name is filled in for the sender of the message, not for the newcomer, so the greeting
    // says "undefined". The link is also HTML, while the message is sent as Markdown.
    test("the greeting does not know the name of the newcomer", async () => {
        const newcomer = createUser({ first_name: "Taras" });
        const group = await createGreetingGroup("Hello, %NAME%!");

        await join(group, [newcomer]);

        expect(telegram.payloads("sendMessage")[0].text).toBe(
            `Hello, <a href="tg://user?id=${newcomer.id}">undefined</a>!`,
        );
    });

    test("the greeting of a banned newcomer is removed again", async () => {
        const newcomer = createBannedPerson();
        const group = await createGreetingGroup("Welcome!");

        await join(group, [newcomer]);

        expect(bannedUsers()).toEqual([newcomer.id]);
        const greeting = telegram.calls("sendMessage");
        expect(greeting).toHaveLength(1);
        expect(() => telegram.lastBotMessage(group.id)).toThrow("no message");
    });
});

import { describe, expect, test } from "bun:test";
import type { User } from "@grammyjs/types";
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
            Response.json({
                ok: true,
                result: { reasons: [1], offenses: 1, messages: null, time_added: "" },
            }),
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

    test("in slow mode a newcomer may write right after joining", async () => {
        const newcomer = createUser();
        const group = await createGroup({
            owner: createUser(),
            settings: {
                ...SETTINGS,
                slow_mode: true,
                slow_mode_minutes: 5,
                slow_mode_notification: false,
            },
        });

        await join(group, [newcomer]);
        const firstMessage = await sendMessage({ chat: group, from: newcomer, text: "Привіт" });

        expect(wasDeleted(firstMessage)).toBe(false);
    });
});

test.each(["an anonymous admin", "the linked channel"])(
    "a listed user added by %s is banned all the same",
    async (adder) => {
        const linked = { id: -1_002_888_000_077, type: "channel", title: "News" } as const;
        stubHttp("https://api.cas.chat/", () =>
            Response.json({ ok: true, result: { reasons: [1] } }),
        );
        const group = await createGroup({
            owner: createUser(),
            linkedChannelId: linked.id,
            settings: { cas_check: true },
        });
        const spammer = createUser();

        await sendMessage({
            chat: group,
            from: createUser({ is_bot: true, first_name: "Group" }),
            sender_chat: adder === "an anonymous admin" ? group : linked,
            new_chat_members: [spammer],
        });

        expect(telegram.payloads("banChatMember")).toMatchObject([{ user_id: spammer.id }]);
    },
);

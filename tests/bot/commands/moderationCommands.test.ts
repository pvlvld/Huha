import { beforeEach, describe, expect, jest, test } from "bun:test";
import {
    botOwner,
    createGroup,
    createUser,
    sendMessage,
    settle,
    telegram,
} from "../../support/bot";
import { stubHttp } from "../../support/network";
import {
    actions,
    anonymousAdminOf,
    deletedIds,
    existingMessage,
    privileged,
    textsTo,
} from "./helpers";
import { collectReports } from "../../support/logs";

const { group } = privileged;
const NO_RIGHTS = { code: 400, description: "Bad Request: not enough rights" };

const offence = () => existingMessage({ chat: group, from: createUser(), text: "spam" });

const CHANNEL = { id: -1_002_888_000_002, type: "channel", title: "Spam channel" } as const;
/** A message sent as a channel has a shared service account in `from`. */
const channelPost = () =>
    existingMessage({
        chat: group,
        from: createUser({ is_bot: true, first_name: "Channel" }),
        sender_chat: CHANNEL,
        text: "spam",
    });

// A command from somebody who may not use it is checked like any message, CAS included.
beforeEach(() => stubHttp("https://api.cas.chat/", () => Response.json({ ok: false })));

describe("!ban", () => {
    test.each(["owner", "moderator"] as const)(
        "the %s of the privileged chat bans by reply",
        async (role) => {
            const spam = offence();

            const command = await sendMessage({
                chat: group,
                from: privileged[role],
                text: "!ban",
                reply_to_message: spam,
            });

            expect(telegram.payloads("banChatMember")).toEqual([
                { chat_id: group.id, user_id: spam.from.id },
            ]);
            expect(deletedIds()).toEqual([command.message_id]);
        },
    );

    test("an anonymous admin of the privileged chat can ban", async () => {
        const spam = offence();
        await sendMessage({
            chat: group,
            ...anonymousAdminOf(group),
            text: "!ban",
            reply_to_message: spam,
        });
        expect(telegram.payloads("banChatMember")).toEqual([
            { chat_id: group.id, user_id: spam.from.id },
        ]);
    });

    test.each(["member", "limitedAdmin"] as const)(
        "a %s of the privileged chat bans nobody",
        async (role) => {
            await sendMessage({
                chat: group,
                from: privileged[role],
                text: "!ban",
                reply_to_message: offence(),
            });

            expect(telegram.calls("banChatMember")).toEqual([]);
            expect(deletedIds()).toEqual([]);
        },
    );

    test("an id in the command wins over the replied message", async () => {
        await sendMessage({
            chat: group,
            from: privileged.moderator,
            text: "!ban  12345 spam",
            reply_to_message: offence(),
        });
        expect(telegram.payloads("banChatMember")).toEqual([{ chat_id: group.id, user_id: 12345 }]);
    });

    test("a word instead of an id is ignored in a reply", async () => {
        const spam = offence();
        await sendMessage({
            chat: group,
            from: privileged.moderator,
            text: "!ban spammer",
            reply_to_message: spam,
        });
        expect(telegram.payloads("banChatMember")).toEqual([
            { chat_id: group.id, user_id: spam.from.id },
        ]);
    });

    test("without a target the bot explains the format and removes the hint after 30 seconds", async () => {
        jest.useFakeTimers();
        await sendMessage({ chat: group, from: privileged.moderator, text: "!ban" });
        const hint = telegram.lastBotMessage(group.id);
        expect(hint.text).toContain("Не вдалося розпізнати ID.");
        expect(hint.text).toContain("!ban 123456");

        jest.advanceTimersByTime(29_999);
        await settle();
        expect(deletedIds()).not.toContain(hint.message_id);
        jest.advanceTimersByTime(1);
        await settle();

        expect(deletedIds()).toContain(hint.message_id);
        expect(telegram.calls("banChatMember")).toEqual([]);
    });

    test.each([
        { settings: { reply_ttl: 5 }, isRemoved: true },
        { settings: { reply_remove: false, reply_ttl: 5 }, isRemoved: false },
    ])("the hint follows the chat settings: $settings", async ({ settings, isRemoved }) => {
        jest.useFakeTimers();
        const chat = await createGroup({ settings });
        await sendMessage({ chat, from: botOwner, text: "!ban" });
        const hint = telegram.lastBotMessage(chat.id);

        jest.advanceTimersByTime(5_000);
        await settle();

        expect(deletedIds().includes(hint.message_id)).toBe(isRemoved);
    });

    test("when Telegram refuses, the chat gets an answer and the failure is logged", async () => {
        const reports = collectReports();
        telegram.fail("banChatMember", NO_RIGHTS);

        await sendMessage({ chat: group, from: privileged.moderator, text: "!ban 12345" });

        expect(textsTo(group)).toEqual([
            expect.stringContaining("Не вдалося заблокувати вказаний ID."),
        ]);
        expect(reports()).toEqual([expect.stringContaining(NO_RIGHTS.description)]);
        expect(textsTo(botOwner)).toEqual([]);
    });

    test("a reply to a channel's message bans the channel, not the shared service account", async () => {
        const spam = channelPost();

        await sendMessage({
            chat: group,
            from: privileged.moderator,
            text: "!ban",
            reply_to_message: spam,
        });

        expect(telegram.payloads("banChatSenderChat")).toEqual([
            { chat_id: group.id, sender_chat_id: CHANNEL.id },
        ]);
        expect(telegram.calls("banChatMember")).toEqual([]);
    });
});

describe("!unban", () => {
    test.each(["owner", "moderator"] as const)(
        "the %s of the privileged chat unbans by reply",
        async (role) => {
            const spam = offence();

            const command = await sendMessage({
                chat: group,
                from: privileged[role],
                text: "!unban",
                reply_to_message: spam,
            });

            expect(telegram.payloads("unbanChatMember")).toEqual([
                { chat_id: group.id, user_id: spam.from.id, only_if_banned: true },
            ]);
            expect(deletedIds()).toEqual([command.message_id]);
        },
    );

    test.each(["member", "limitedAdmin"] as const)(
        "a %s of the privileged chat unbans nobody",
        async (role) => {
            await sendMessage({
                chat: group,
                from: privileged[role],
                text: "!unban",
                reply_to_message: offence(),
            });

            expect(telegram.calls("unbanChatMember")).toEqual([]);
            expect(deletedIds()).toEqual([]);
        },
    );

    // Without `only_if_banned` Telegram would remove a person who is still in the chat.
    test("unbans by id, without removing somebody who is not banned", async () => {
        const command = await sendMessage({
            chat: group,
            from: privileged.moderator,
            text: "!unban 12345",
        });

        expect(telegram.payloads("unbanChatMember")).toEqual([
            { chat_id: group.id, user_id: 12345, only_if_banned: true },
        ]);
        expect(deletedIds()).toEqual([command.message_id]);
    });

    test("a reply to a channel's message unbans the channel", async () => {
        await sendMessage({
            chat: group,
            from: privileged.moderator,
            text: "!unban",
            reply_to_message: channelPost(),
        });

        expect(telegram.payloads("unbanChatSenderChat")).toEqual([
            { chat_id: group.id, sender_chat_id: CHANNEL.id },
        ]);
        expect(telegram.calls("unbanChatMember")).toEqual([]);
    });

    test("without a target nothing happens", async () => {
        await sendMessage({ chat: group, from: privileged.moderator, text: "!unban" });
        expect(telegram.calls()).toEqual([]);
    });

    test("the command is deleted even when Telegram refuses to unban", async () => {
        telegram.fail("unbanChatMember", NO_RIGHTS);
        const command = await sendMessage({
            chat: group,
            from: botOwner,
            text: "!unban",
            reply_to_message: offence(),
        });
        expect(deletedIds()).toEqual([command.message_id]);
    });
});

describe("!mute", () => {
    test("a moderator of the privileged chat mutes a user by id, without an end date", async () => {
        const command = await sendMessage({
            chat: group,
            from: privileged.moderator,
            text: "!mute 12345",
        });

        expect(telegram.payloads("restrictChatMember")).toEqual([
            { chat_id: group.id, user_id: 12345, permissions: { can_send_messages: false } },
        ]);
        expect(deletedIds()).toEqual([command.message_id]);
    });

    test.each(["member", "limitedAdmin"] as const)(
        "a %s of the privileged chat mutes nobody",
        async (role) => {
            await sendMessage({ chat: group, from: privileged[role], text: "!mute 12345" });
            expect(telegram.calls("restrictChatMember")).toEqual([]);
            expect(deletedIds()).toEqual([]);
        },
    );

    test("a reply is not enough: the bot asks for an id", async () => {
        await sendMessage({
            chat: group,
            from: privileged.moderator,
            text: "!mute",
            reply_to_message: offence(),
        });

        expect(telegram.calls("restrictChatMember")).toEqual([]);
        expect(textsTo(group)).toEqual([expect.stringContaining("!mute 123456")]);
        expect(telegram.lastBotMessage(group.id).text).toContain(
            "@Get\\_Channel\\_User\\_Telegram\\_ID\\_Bot",
        );
    });

    test("in any other chat it is ignored, even for the bot owner and the chat owner", async () => {
        const chatOwner = createUser();
        const other = await createGroup({ owner: chatOwner, settings: { gif: false } });

        await sendMessage({ chat: other, from: botOwner, text: "!mute 12345" });
        await sendMessage({ chat: other, from: chatOwner, text: "!mute 12345" });

        expect(actions()).toEqual([]);
    });
});

describe("!del", () => {
    test("the bot owner deletes the replied message together with the command", async () => {
        const spam = offence();
        const command = await sendMessage({
            chat: group,
            from: botOwner,
            text: "!del",
            reply_to_message: spam,
        });
        expect(deletedIds().sort()).toEqual([spam.message_id, command.message_id].sort());
    });

    test.each(["owner", "moderator", "member"] as const)(
        "the %s of the privileged chat cannot use it",
        async (role) => {
            await sendMessage({
                chat: group,
                from: privileged[role],
                text: "!del",
                reply_to_message: offence(),
            });
            expect(deletedIds()).toEqual([]);
        },
    );

    test("without a reply only the command is deleted", async () => {
        const command = await sendMessage({ chat: group, from: botOwner, text: "!del" });
        expect(deletedIds()).toEqual([command.message_id]);
    });

    test("the replied message is deleted even when the command cannot be, and the failure is logged", async () => {
        const reports = collectReports();
        telegram.fail("deleteMessage", {
            code: 400,
            description: "Bad Request: message can't be deleted",
        });
        const spam = offence();

        await sendMessage({ chat: group, from: botOwner, text: "!del", reply_to_message: spam });

        expect(deletedIds()).toContain(spam.message_id);
        expect(telegram.message(group.id, spam.message_id)).toBeUndefined();
        expect(reports()).toEqual([expect.stringContaining("message can't be deleted")]);
        expect(textsTo(botOwner)).toEqual([]);
    });
});

test("!del: only the failure to delete the command is logged, not the one for the replied message", async () => {
    const reports = collectReports();
    telegram.fail(
        "deleteMessage",
        { code: 400, description: "Bad Request: message can't be deleted" },
        2,
    );
    await sendMessage({ chat: group, from: botOwner, text: "!del", reply_to_message: offence() });
    expect(deletedIds()).toHaveLength(2);
    expect(reports()).toHaveLength(1);
    expect(textsTo(botOwner)).toEqual([]);
});

describe("!wipe", () => {
    test("the bot owner bans the author of a message and deletes everything they wrote", async () => {
        const chat = await createGroup({ settings: { gif: false } });
        const spam = existingMessage({ chat, from: createUser(), text: "spam" });

        await sendMessage({ chat, from: botOwner, text: "!wipe", reply_to_message: spam });

        expect(telegram.payloads("banChatMember")).toEqual([
            { chat_id: chat.id, user_id: spam.from.id, until_date: 0, revoke_messages: true },
        ]);
    });

    test("an id in the command wins over the replied message", async () => {
        const chat = await createGroup({ settings: { gif: false } });
        const spam = existingMessage({ chat, from: createUser(), text: "spam" });
        await sendMessage({ chat, from: botOwner, text: "!wipe 12345", reply_to_message: spam });
        expect(telegram.payloads("banChatMember")).toMatchObject([{ user_id: 12345 }]);
    });

    test("a reply to a channel's message bans the channel", async () => {
        await sendMessage({
            chat: group,
            from: botOwner,
            text: "!wipe",
            reply_to_message: channelPost(),
        });

        expect(telegram.payloads("banChatSenderChat")).toEqual([
            { chat_id: group.id, sender_chat_id: CHANNEL.id },
        ]);
        expect(telegram.calls("banChatMember")).toEqual([]);
    });

    test("nothing happens without a target, and a refusal by Telegram is not reported", async () => {
        const chat = await createGroup({ settings: { gif: false } });
        await sendMessage({ chat, from: botOwner, text: "!wipe" });
        expect(telegram.calls()).toEqual([]);

        telegram.fail("banChatMember", NO_RIGHTS);
        await sendMessage({ chat, from: botOwner, text: "!wipe 12345" });
        expect(telegram.calls("sendMessage")).toEqual([]);
    });
});

test.each(["!ban 12345", "!mute 12345"])(
    "%s does not fail when the command itself cannot be deleted",
    async (command) => {
        telegram.fail("deleteMessage", {
            code: 400,
            description: "Bad Request: message can't be deleted",
        });

        await sendMessage({ chat: group, from: privileged.moderator, text: command });
    },
);

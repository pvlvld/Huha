import { describe, expect, test } from "bun:test";
import {
    administrator,
    botOwner,
    createGroup,
    createUser,
    privateChat,
    sendMessage,
    storedSettings,
    telegram,
    type IMessageInput,
} from "../../support/bot";
import { actions, anonymousAdminOf, deletedIds, textsTo } from "./helpers";

const LINKED_CHANNEL = {
    id: -1_002_777_000_001,
    type: "channel" as const,
    title: "Linked channel",
};
const OTHER_CHANNEL = { id: -1_002_777_000_002, type: "channel" as const, title: "Other channel" };

/** Everyone who can write to one group, with the fields of their messages. */
async function groupWithEveryRole(settings = {}) {
    const [owner, moderator, limitedAdmin, member] = Array.from({ length: 4 }, () => createUser());
    const group = await createGroup({
        owner,
        admins: [moderator, administrator(limitedAdmin, { can_restrict_members: false })],
        members: [member],
        linkedChannelId: LINKED_CHANNEL.id,
        settings: { cas_check: false, ...settings },
    });
    const senders = {
        "the chat owner": { from: owner },
        "an admin who can delete messages and restrict members": { from: moderator },
        "an admin without one of these rights": { from: limitedAdmin },
        "an anonymous admin": anonymousAdminOf(group),
        "the linked channel": { from: createUser({ is_bot: true }), sender_chat: LINKED_CHANNEL },
        "another channel": { from: createUser({ is_bot: true }), sender_chat: OTHER_CHANNEL },
        "an ordinary member": { from: member },
        "the bot owner": { from: botOwner },
    } satisfies Record<string, Partial<IMessageInput>>;
    return { group, senders };
}

describe("/ru_remove", () => {
    test.each([
        "the chat owner",
        "an admin who can delete messages and restrict members",
        "an anonymous admin",
        "the linked channel",
        "the bot owner",
    ] as const)("%s turns the deletion of Russian messages off", async (role) => {
        const { group, senders } = await groupWithEveryRole();

        const command = await sendMessage({ chat: group, ...senders[role], text: "/ru_remove" });

        expect(await storedSettings(group)).toMatchObject({ ru_remove: false });
        expect(textsTo(group)).toEqual(["Вимкнено видалення російської."]);
        expect(deletedIds()).toEqual([command.message_id]);
    });

    test.each([
        "an admin without one of these rights",
        "another channel",
        "an ordinary member",
    ] as const)("%s cannot use it", async (role) => {
        const { group, senders } = await groupWithEveryRole();
        await sendMessage({ chat: group, ...senders[role], text: "/ru_remove" });
        expect(await storedSettings(group)).not.toHaveProperty("ru_remove");
        expect(actions()).toEqual([]);
    });

    test("with ignore_roles on, any admin can use it, but not a member", async () => {
        const { group, senders } = await groupWithEveryRole({ ignore_roles: true });

        await sendMessage({ chat: group, ...senders["an ordinary member"], text: "/ru_remove" });
        expect(actions()).toEqual([]);

        await sendMessage({
            chat: group,
            ...senders["an admin without one of these rights"],
            text: "/ru_remove",
        });
        expect(await storedSettings(group)).toMatchObject({ ru_remove: false });
    });

    test("a second use turns it back on", async () => {
        const { group, senders } = await groupWithEveryRole({ ru_remove: false });
        await sendMessage({ chat: group, ...senders["the chat owner"], text: "/ru_remove" });
        expect(textsTo(group)).toEqual(["Увімкнено видалення російської."]);
        expect(await storedSettings(group)).not.toHaveProperty("ru_remove");
    });

    test("the setting changes even when the bot can neither answer nor delete the command", async () => {
        const { group, senders } = await groupWithEveryRole();
        telegram.fail("sendMessage", {
            code: 403,
            description: "Forbidden: bot can't send messages",
        });
        telegram.fail("deleteMessage", {
            code: 400,
            description: "Bad Request: message can't be deleted",
        });
        await sendMessage({ chat: group, ...senders["the chat owner"], text: "/ru_remove" });
        expect(await storedSettings(group)).toMatchObject({ ru_remove: false });
    });

    test("it is a group command", async () => {
        const user = createUser();
        await sendMessage({ chat: privateChat(user), from: user, text: "/ru_remove" });
        expect(actions()).toEqual([]);
    });
});

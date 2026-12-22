import { describe, expect, jest, test } from "bun:test";
import type { Message, User } from "@grammyjs/types";
import { administrator, botOwner, createUser, telegram, type IGroup } from "../../support/bot";
import { createChat, writeRussian } from "../fixtures";

// Admins may write in Russian while `ignore_admins` is on (the default), so a deleted message means "not an admin".
async function isModerated(chat: IGroup, from: User, extra?: Partial<Message>): Promise<boolean> {
    telegram.clearCalls();
    const message = await writeRussian(chat, from, extra);
    return telegram
        .payloads("deleteMessage")
        .some((payload) => payload.message_id === message.message_id);
}

describe("who counts as an admin", () => {
    test("the creator and admins who can delete messages and restrict members", async () => {
        const [creator, moderator, member] = [createUser(), createUser(), createUser()];
        const chat = await createChat({ owner: creator, admins: [moderator], members: [member] });

        expect(await isModerated(chat, creator)).toBe(false);
        expect(await isModerated(chat, moderator)).toBe(false);
        expect(await isModerated(chat, member)).toBe(true);
    });

    for (const right of ["can_delete_messages", "can_restrict_members"] as const) {
        test(`an admin without ${right} counts only when ignore_roles is on`, async () => {
            const admin = createUser();
            const admins = [administrator(admin, { [right]: false })];
            const strict = await createChat({ admins });
            const relaxed = await createChat({ admins, settings: { ignore_roles: true } });

            expect(await isModerated(strict, admin)).toBe(true);
            expect(await isModerated(relaxed, admin)).toBe(false);
        });
    }

    test("ignore_roles does not turn ordinary members into admins", async () => {
        const chat = await createChat({ admins: [createUser()], settings: { ignore_roles: true } });

        expect(await isModerated(chat, createUser())).toBe(true);
    });

    test("an admin of another chat is an ordinary member here", async () => {
        const admin = createUser();
        await createChat({ admins: [admin] });
        const chat = await createChat({ admins: [createUser()] });

        expect(await isModerated(chat, admin)).toBe(true);
    });

    test("in a chat without a linked channel, a member is not an admin even the first time", async () => {
        const chat = await createChat({ linkedChannelId: null });

        expect(await isModerated(chat, createUser())).toBe(true);
    });

    test("the bot owner counts in every chat", async () => {
        expect(await isModerated(await createChat(), botOwner)).toBe(false);
    });
});

describe("messages sent on behalf of a chat", () => {
    const groupBot = () => createUser({ first_name: "Group", is_bot: true });
    const someChannel = { id: -1_003_000_000_002, type: "channel", title: "Some channel" } as const;

    test("an anonymous admin counts as an admin", async () => {
        const chat = await createChat();

        expect(await isModerated(chat, groupBot(), { sender_chat: chat })).toBe(false);
    });

    test("the linked channel counts, any other channel does not", async () => {
        const chat = await createChat({ linkedChannelId: -1_003_000_000_003 });
        const linked = { ...someChannel, id: -1_003_000_000_003 };

        expect(await isModerated(chat, groupBot(), { sender_chat: linked })).toBe(false);
        expect(await isModerated(chat, groupBot(), { sender_chat: someChannel })).toBe(true);
    });

    test("after a failed lookup of the linked channel, it is looked up again a minute later", async () => {
        jest.useFakeTimers();
        const linked = { ...someChannel, id: -1_003_000_000_004 };
        const admin = createUser();
        const chat = await createChat({ admins: [admin], linkedChannelId: linked.id });
        // Loading the admins asks for the chat too. After this message only the channel lookup is left to fail.
        await writeRussian(chat, admin);
        telegram.fail("getChat", { code: 403, description: "Forbidden" });

        expect(await isModerated(chat, groupBot(), { sender_chat: linked })).toBe(true);
        telegram.reset();
        expect(await isModerated(chat, groupBot(), { sender_chat: linked })).toBe(true);
        expect(telegram.payloads("getChat")).toEqual([]);

        jest.advanceTimersByTime(61_000);
        expect(await isModerated(chat, groupBot(), { sender_chat: linked })).toBe(false);
    });

    test("the linked channel is looked up only for a message sent as a channel", async () => {
        const admin = createUser();
        const chat = await createChat({ admins: [admin] });
        await writeRussian(chat, admin);

        await isModerated(chat, createUser());

        expect(telegram.payloads("getChat")).toEqual([]);
    });

    test("a channel linked later is recognized within six hours", async () => {
        jest.useFakeTimers();
        const admin = createUser();
        const chat = await createChat({ admins: [admin], linkedChannelId: null });
        const post = () => isModerated(chat, groupBot(), { sender_chat: someChannel });
        expect(await post()).toBe(true);

        telegram.addChat({
            info: { ...chat, linked_chat_id: someChannel.id },
            members: new Map([[admin.id, administrator(admin)]]),
            memberCount: 10,
        });
        expect(await post()).toBe(true);

        jest.advanceTimersByTime(6 * 60 * 60 * 1000 + 1000);
        expect(await post()).toBe(false);
    });

    describe("forwards, when ignore_forward is off", () => {
        const forwardFrom = (sender_chat: Message["sender_chat"]): Partial<Message> => ({
            forward_origin: { type: "chat", date: 0, sender_chat: sender_chat! },
        });

        test("a member who forwards an anonymous admin's message is still a member", async () => {
            const chat = await createChat({ settings: { ignore_forward: false } });

            expect(await isModerated(chat, createUser(), forwardFrom(chat))).toBe(true);
        });

        test("a foreign group that forwards its own message is not an admin", async () => {
            const chat = await createChat({ settings: { ignore_forward: false } });
            const foreign = {
                id: -1_003_000_000_005,
                type: "supergroup",
                title: "Foreign",
            } as const;

            expect(
                await isModerated(chat, groupBot(), {
                    sender_chat: foreign,
                    ...forwardFrom(foreign),
                }),
            ).toBe(true);
            expect(await isModerated(chat, groupBot(), { sender_chat: foreign })).toBe(true);
        });
    });
});

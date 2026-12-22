import type { Chat } from "@grammyjs/types";
import { describe, expect, test } from "bun:test";
import {
    administrator,
    botOwner,
    createGroup,
    createUser,
    editMessage,
    sendMessage,
    storedSettings,
    telegram,
} from "../../support/bot";
import { chatWith, isDeleted, post, RUSSIAN, sentTo, UKRAINIAN } from "./helpers";

const anonymousAdmin = () => createUser({ first_name: "Group", username: "GroupAnonymousBot", is_bot: true });
const channelSender = () => createUser({ first_name: "Channel", username: "Channel_Bot", is_bot: true });

describe("whose messages are checked", () => {
    test("everybody but the staff by default, and the staff too when ignore_admins is off", async () => {
        for (const ignore_admins of [true, false]) {
            const [owner, moderator, member] = [createUser(), createUser(), createUser()];
            const group = await chatWith({ ignore_admins }, { owner, admins: [moderator] });

            for (const from of [owner, moderator, botOwner]) {
                const message = await sendMessage({ chat: group, from, text: RUSSIAN });
                expect(isDeleted(message)).toBe(!ignore_admins);
            }
            expect(isDeleted(await sendMessage({ chat: group, from: member, text: RUSSIAN }))).toBe(true);
        }
    });

    test.each([
        ["delete messages", { can_delete_messages: false }],
        ["ban", { can_restrict_members: false }],
    ])("an admin without the right to %s is exempt only with ignore_roles", async (_, rights) => {
        for (const ignore_roles of [false, true]) {
            const admin = createUser();
            const group = await chatWith({ ignore_roles, gif: false }, { admins: [administrator(admin, rights)] });

            const message = await sendMessage({ chat: group, from: admin, text: RUSSIAN });

            expect(isDeleted(message)).toBe(!ignore_roles);
        }
    });

    test("an anonymous admin, who writes in the name of the chat, is exempt", async () => {
        for (const ignore_admins of [true, false]) {
            const group = await chatWith({ ignore_admins });
            const message = await sendMessage({
                chat: group,
                from: anonymousAdmin(),
                sender_chat: group,
                text: RUSSIAN,
            });
            expect(isDeleted(message)).toBe(!ignore_admins);
        }
    });

    test("the linked channel is exempt, any other channel is not", async () => {
        const linkedChannelId = -1_002_555_000_001;
        const group = await chatWith({ gif: false }, { linkedChannelId });
        const writeAs = (id: number) =>
            sendMessage({
                chat: group,
                from: channelSender(),
                sender_chat: { id, type: "channel", title: "News" } as Chat.ChannelChat,
                text: RUSSIAN,
            });

        expect(isDeleted(await writeAs(linkedChannelId))).toBe(false);
        expect(isDeleted(await writeAs(-1_002_555_000_002))).toBe(true);
    });

    // BUG?: without a linked channel, isFromAdmin compares two undefined ids and takes the sender for the
    // channel. The lookup is cached as -1 afterwards, so only the first message after a restart gets through.
    test("in a chat without a linked channel, the first Russian message of a member stays", async () => {
        const member = createUser();
        const group = await chatWith({}, { linkedChannelId: null });

        const first = await sendMessage({ chat: group, from: member, text: RUSSIAN });
        const second = await sendMessage({ chat: group, from: member, text: RUSSIAN });

        expect([isDeleted(first), isDeleted(second)]).toEqual([false, true]);
    });

    test("when Telegram does not return the admins, the stored ones are exempt", async () => {
        const [admin, member] = [createUser(), createUser()];
        const group = await chatWith({}, { admins: [admin] });
        telegram.fail("getChatAdministrators", { code: 400, description: "Bad Request: CHAT_ADMIN_REQUIRED" }, 10);

        expect(isDeleted(await sendMessage({ chat: group, from: admin, text: RUSSIAN }))).toBe(false);
        expect(isDeleted(await sendMessage({ chat: group, from: member, text: RUSSIAN }))).toBe(true);
    });
});

describe("which messages are checked", () => {
    test("in a chat the bot has never seen, the default settings apply and the chat is stored", async () => {
        const group = await createGroup({ owner: createUser() });

        const message = await sendMessage({ chat: group, from: createUser(), text: RUSSIAN });

        expect(isDeleted(message)).toBe(true);
        expect(sentTo(group)).toHaveLength(1);
        expect(await storedSettings(group)).toBeDefined();
    });

    test("captions of photos are checked like text", async () => {
        const photo = [{ file_id: "photo", file_unique_id: "photo", width: 10, height: 10 }];
        expect(isDeleted((await post({ photo, caption: RUSSIAN })).message)).toBe(true);
        expect(isDeleted((await post({ photo, caption: UKRAINIAN })).message)).toBe(false);
    });

    test("editing a clean message into a Russian one removes it", async () => {
        const text = await post(UKRAINIAN);
        await editMessage(text.message, { text: RUSSIAN });
        expect(isDeleted(text.message)).toBe(true);

        const caption = await post({ caption: UKRAINIAN });
        await editMessage(caption.message, { caption: RUSSIAN });
        expect(isDeleted(caption.message)).toBe(true);
    });

    test("forwards are checked only when ignore_forward is off", async () => {
        const forward = {
            text: RUSSIAN,
            forward_origin: { type: "user" as const, date: 1, sender_user: createUser() },
        };
        expect(isDeleted((await post(forward)).message)).toBe(false);
        expect(isDeleted((await post(forward, { ignore_forward: false })).message)).toBe(true);
    });

    test("private messages are not moderated", async () => {
        const user = createUser();
        const message = await sendMessage({
            chat: { id: user.id, type: "private", first_name: user.first_name },
            from: user,
            text: RUSSIAN,
        });
        expect(isDeleted(message)).toBe(false);
    });

    test("with removal and replies both off, nothing happens, not even a ban", async () => {
        await post(RUSSIAN, { ru_remove: false, reply_send: false, ru_restrict_type: "ban" });

        expect(telegram.calls("deleteMessage")).toEqual([]);
        expect(telegram.calls("sendMessage")).toEqual([]);
        expect(telegram.calls("banChatMember")).toEqual([]);
    });
});

import type { Chat, User } from "@grammyjs/types";
import { describe, expect, test } from "bun:test";
import { createUser, sendMessage, telegram } from "../../support/bot";
import { chatWith, isDeleted, post, RUSSIAN, sentTo, UKRAINIAN } from "./helpers";

const banned = () => telegram.payloads("banChatMember").map((payload) => payload.user_id);
const voice = { voice: { file_id: "voice", file_unique_id: "voice", duration: 3 } };

// The block lists of names and usernames come from tests/support/env.ts, the ids are in the source.
describe("people on the block lists", () => {
    test.each<[string, Partial<User>]>([
        ["a first name", { first_name: "The Bad Name!" }],
        ["a first and last name together", { first_name: "BAD", last_name: "NAME" }],
        ["the second name on the list", { first_name: "worse name" }],
        ["part of a username", { username: "xx_BadUserName_1" }],
        ["an id", { id: 1000000003 }],
    ])("are banned by %s, and the message is removed", async (_, person) => {
        const { user, group, message } = await post(UKRAINIAN, {}, createUser(person));
        expect(banned()).toEqual([user.id]);
        expect(isDeleted(message)).toBe(true);
        expect(sentTo(group)).toEqual([]);
    });

    test("are banned for any kind of message, even where the language filter is off", async () => {
        const { message } = await post(voice, { ru_letters: false }, createUser({ first_name: "Bad name" }));
        expect(banned()).toHaveLength(1);
        expect(isDeleted(message)).toBe(true);
    });

    test("do not include people with similar names", async () => {
        const { message } = await post(UKRAINIAN, {}, createUser({ first_name: "Bad", username: "name_bad" }));
        expect(banned()).toEqual([]);
        expect(isDeleted(message)).toBe(false);
    });

    test("lose the message even when the ban fails", async () => {
        telegram.fail("banChatMember", { code: 400, description: "Bad Request: not enough rights" });
        const { message } = await post(UKRAINIAN, {}, createUser({ first_name: "Bad name" }));
        expect(isDeleted(message)).toBe(true);
    });

    // BUG?: a message removed as Russian ends the processing, so such a person is not banned until a clean message.
    test("are not banned for a Russian message", async () => {
        const { message } = await post(RUSSIAN, {}, createUser({ first_name: "Bad name" }));
        expect(isDeleted(message)).toBe(true);
        expect(banned()).toEqual([]);
    });

    // BUG?: the block lists are checked before the admin rights, so a chat admin loses every message.
    test("include admins of the chat", async () => {
        const admin = createUser({ first_name: "Bad name" });
        const group = await chatWith({ gif: false }, { admins: [admin] });
        const message = await sendMessage({ chat: group, from: admin, text: UKRAINIAN });
        expect(isDeleted(message)).toBe(true);
        expect(banned()).toEqual([admin.id]);
    });

    // BUG?: for an anonymous admin the bot uses the title of the chat as the name of the sender.
    test("include anonymous admins of a chat whose title is on the list", async () => {
        const group = await chatWith({ gif: false }, { title: "Bad name club" });
        const message = await sendMessage({
            chat: group,
            from: createUser({ first_name: "Group", is_bot: true }),
            sender_chat: group,
            text: UKRAINIAN,
        });
        expect(isDeleted(message)).toBe(true);
        expect(banned()).toEqual([group.id]);
    });

    // BUG?: Telegram bans channels only through banChatSenderChat, so this request always fails.
    test("a listed channel is banned as if it were a user", async () => {
        const channel = { id: -1001000000512, type: "channel", title: "News" } as Chat.ChannelChat;
        const { message } = await post({ text: UKRAINIAN, sender_chat: channel });
        expect(isDeleted(message)).toBe(true);
        expect(banned()).toEqual([channel.id]);
        expect(telegram.calls("banChatSenderChat")).toEqual([]);
    });
});

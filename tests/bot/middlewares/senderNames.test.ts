import { describe, expect, test } from "bun:test";
import { createGroup, createUser, sendMessage, telegram } from "../../support/bot";
import { stubHttp } from "../../support/network";
import { ANONYMOUS_ADMIN, BLOCKED_STICKER_SET, CHANNEL_SENDER, sticker, wasDeleted } from "../updates/content";

const channel = { id: -1_002_888_000_001, type: "channel", title: "Some channel" } as const;
const SETTINGS = { cas_check: false, reply_msg: ["To: %NAME%."], moderation_buttons: false };

const textsTo = (chat: { id: number }): string[] =>
    telegram
        .payloads("sendMessage")
        .filter((call) => call.chat_id === chat.id)
        .map((call) => call.text);

describe("how people are named in messages of the bot", () => {
    test.each([
        ["first and last name", { first_name: "Olena", last_name: "Example" }, "Olena Example"],
        ["only a first name, without a trailing space", { first_name: "Olena" }, "Olena"],
    ])("%s", async (_, names, shown) => {
        const user = createUser(names);
        const group = await createGroup({ owner: createUser(), settings: SETTINGS });

        await sendMessage({ chat: group, from: user, text: "ыыы" });

        expect(textsTo(group)[0]).toStartWith(`To: <a href="tg://user?id=${user.id}">${shown}</a>.`);
    });
});

/** Telegram puts one shared bot account into `from` for everyone who writes as a channel. */
describe("messages written in the name of a channel", () => {
    test("the channel is named, not the shared account", async () => {
        const group = await createGroup({ owner: createUser(), settings: SETTINGS });

        await sendMessage({ chat: group, from: CHANNEL_SENDER, sender_chat: channel, text: "ыыы" });

        expect(textsTo(group)[0]).toStartWith(`To: <a href="tg://user?id=${channel.id}">Some channel</a>.`);
    });

    test("slow mode is counted for each channel separately", async () => {
        const group = await createGroup({
            owner: createUser(),
            settings: { cas_check: false, slow_mode: true, slow_mode_minutes: 5, slow_mode_notification: false },
        });
        const post = { chat: group, from: CHANNEL_SENDER, text: "ok" };

        const first = await sendMessage({ ...post, sender_chat: channel });
        const other = await sendMessage({ ...post, sender_chat: { ...channel, id: channel.id - 1 } });
        const second = await sendMessage({ ...post, sender_chat: channel });

        expect([first, other, second].map(wasDeleted)).toEqual([false, false, true]);
    });

    test("a channel that posts a blocked sticker is banned as a channel", async () => {
        const group = await createGroup({
            owner: createUser(),
            settings: { cas_check: false, media_restrict_type: "ban" },
        });

        await sendMessage({
            chat: group,
            from: CHANNEL_SENDER,
            sender_chat: channel,
            ...sticker(BLOCKED_STICKER_SET),
        });

        expect(telegram.payloads("banChatSenderChat")).toEqual([{ chat_id: group.id, sender_chat_id: channel.id }]);
        expect(telegram.calls("banChatMember")).toEqual([]);
    });

    // BUG?: Telegram can only ban a channel (banChatSenderChat), not mute it. The request uses the id of the
    // channel as a user id and is refused.
    test("a mute of a channel is requested as if it were a user", async () => {
        const group = await createGroup({ owner: createUser(), settings: { cas_check: false } });

        await sendMessage({
            chat: group,
            from: CHANNEL_SENDER,
            sender_chat: channel,
            ...sticker(BLOCKED_STICKER_SET),
        });

        expect(telegram.payloads("restrictChatMember")).toEqual([
            expect.objectContaining({ chat_id: group.id, user_id: channel.id }),
        ]);
    });

    // BUG?: the same mix-up for blocked names: banChatMember with the id of a channel does not work in Telegram.
    test("a channel with a blocked name is banned as if it were a user", async () => {
        const group = await createGroup({ owner: createUser(), settings: { cas_check: false } });

        const message = await sendMessage({
            chat: group,
            from: CHANNEL_SENDER,
            sender_chat: { ...channel, title: "Bad Name" },
            text: "ok",
        });

        expect(wasDeleted(message)).toBe(true);
        expect(telegram.payloads("banChatMember")).toEqual([{ chat_id: group.id, user_id: channel.id }]);
        expect(telegram.calls("banChatSenderChat")).toEqual([]);
    });

    test("a blocked username of the channel counts as well", async () => {
        const group = await createGroup({ owner: createUser(), settings: { cas_check: false } });

        const message = await sendMessage({
            chat: group,
            from: CHANNEL_SENDER,
            sender_chat: { ...channel, username: "my_badusername" },
            text: "ok",
        });

        expect(wasDeleted(message)).toBe(true);
    });

    // BUG?: CAS lists users, but it is asked about the id of the channel.
    test("a channel is looked up in CAS", async () => {
        const group = await createGroup({ owner: createUser(), settings: { cas_check: true } });
        const asked: string[] = [];
        stubHttp("https://api.cas.chat/", (url) => {
            asked.push(new URL(url).searchParams.get("user_id")!);
            return Response.json({ ok: false });
        });

        await sendMessage({ chat: group, from: CHANNEL_SENDER, sender_chat: channel, text: "ok" });

        expect(asked).toEqual([String(channel.id)]);
    });

    test("an anonymous admin writes as the chat itself and is never looked up or slowed down", async () => {
        const group = await createGroup({
            owner: createUser(),
            settings: { cas_check: true, slow_mode: true, slow_mode_minutes: 5 },
        });
        const post = { chat: group, from: ANONYMOUS_ADMIN, sender_chat: group, text: "ok" };

        await sendMessage(post);
        await sendMessage(post);

        expect(telegram.calls("deleteMessage")).toEqual([]);
        expect(telegram.calls("sendMessage")).toEqual([]);
    });
});

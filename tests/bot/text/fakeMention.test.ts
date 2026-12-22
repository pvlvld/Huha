import type { MessageEntity } from "@grammyjs/types";
import { describe, expect, test } from "bun:test";
import { createUser, sendMessage, telegram } from "../../support/bot";
import { chatWith, isDeleted, post, sentTo } from "./helpers";

/** Text that looks like a mention of @olena_ok but opens another page. */
const link = (offset: number): MessageEntity => ({
    type: "text_link",
    offset,
    length: 9,
    url: "https://example.com",
});
const FAKE = { text: "Пишіть @olena_ok", entities: [link(7)] };

describe("a link disguised as a @username (del_fake_username)", () => {
    test("is removed with an explanation that names the author", async () => {
        const user = createUser({ first_name: "Taras", last_name: "<T>", username: "taras_ok" });
        const { group, message } = await post(FAKE, { gif: false }, user);

        expect(isDeleted(message)).toBe(true);
        expect(sentTo(group)).toHaveLength(1);
        expect(sentTo(group)[0]).toMatchObject({
            parse_mode: "HTML",
            link_preview_options: { is_disabled: true },
        });
        expect(sentTo(group)[0].text).toStartWith(
            `Повідомлення <a href="tg://user?id=${user.id}">Taras &lt;T&gt;</a> було видалено через використання`,
        );
    });

    test("stays when the setting is off", async () => {
        const { group, message } = await post(FAKE, { del_fake_username: false });
        expect(isDeleted(message)).toBe(false);
        expect(sentTo(group)).toEqual([]);
    });

    test("stays when an admin posts it", async () => {
        const admin = createUser();
        const group = await chatWith({ gif: false }, { admins: [admin] });
        expect(isDeleted(await sendMessage({ chat: group, from: admin, ...FAKE }))).toBe(false);
    });

    test.each([
        ["a link with other text", { text: "Пишіть сюди гарно", entities: [link(7)] }],
        [
            "a real mention",
            { text: "@olena_ok", entities: [{ type: "mention", offset: 0, length: 9 } as const] },
        ],
        ["a mention next to a link", { text: "@olena_ok докладніше", entities: [link(10)] }],
    ])("does not include %s", async (_, content) => {
        expect(isDeleted((await post(content)).message)).toBe(false);
    });

    test("is removed even where Russian messages only get a reply, and replies even where replies are off", async () => {
        const replyOnly = await post(FAKE, { ru_remove: false });
        expect(isDeleted(replyOnly.message)).toBe(true);
        const removeOnly = await post(FAKE, { reply_send: false });
        expect(sentTo(removeOnly.group)).toHaveLength(1);
    });

    test("is removed even when the explanation cannot be sent", async () => {
        const group = await chatWith({ gif: false });
        telegram.fail(
            "sendMessage",
            { code: 400, description: "Bad Request: can't parse entities" },
            1,
            group.id,
        );
        expect(isDeleted(await sendMessage({ chat: group, from: createUser(), ...FAKE }))).toBe(
            true,
        );
    });

    test("the explanation is valid HTML: its only link is closed once", async () => {
        const { group } = await post(FAKE);
        const { text } = sentTo(group)[0];
        expect(text.match(/<a /g)).toHaveLength(1);
        expect(text.match(/<\/a>/g)).toHaveLength(1);
    });

    test("the author without a username is linked by id", async () => {
        const { group } = await post(FAKE);
        expect(sentTo(group)[0].text).toMatch(/<a href="tg:\/\/user\?id=\d+">Olena<\/a>/);
    });

    test("is found in a photo caption too", async () => {
        const { message } = await post({ caption: FAKE.text, caption_entities: FAKE.entities });
        expect(isDeleted(message)).toBe(true);
    });

    test.each([
        ["the language filter is off", { ru_letters: false }],
        [
            "Russian messages are neither removed nor answered",
            { ru_remove: false, reply_send: false },
        ],
    ])("is removed when %s", async (_, settings) => {
        const { group, message } = await post(FAKE, settings);
        expect(isDeleted(message)).toBe(true);
        expect(sentTo(group)).toHaveLength(1);
    });

    test("is removed in a forwarded message, although the language filter skips those", async () => {
        const origin = { type: "hidden_user", sender_user_name: "Someone", date: 0 } as const;
        expect(isDeleted((await post({ ...FAKE, forward_origin: origin })).message)).toBe(true);
    });

    test("stays when an admin posts it with the language filter off", async () => {
        const admin = createUser();
        const group = await chatWith({ ru_letters: false }, { admins: [admin] });
        expect(isDeleted(await sendMessage({ chat: group, from: admin, ...FAKE }))).toBe(false);
    });
});

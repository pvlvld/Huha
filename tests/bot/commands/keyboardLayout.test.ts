import { describe, expect, test } from "bun:test";
import { createGroup, createUser, privateChat, sendMessage, telegram } from "../../support/bot";
import { actions, existingMessage } from "./helpers";

const newGroup = () => createGroup({ settings: { cas_check: false } });

describe("fixing text typed in the wrong keyboard layout", () => {
    test.each([",kz", "<kz", ",kznm", "cerf", "kurwa", "KURRRWA", "o kurwa"])(
        "any member replies with %p, and the bot answers the original message with fixed text",
        async (text) => {
            const group = await newGroup();
            const author = createUser({ first_name: "Taras", username: "taras_test" });
            const original = existingMessage({ chat: group, from: author, text: "ghbdsn" });

            await sendMessage({ chat: group, from: createUser(), text, reply_to_message: original });

            expect(telegram.payloads("sendMessage")).toEqual([
                expect.objectContaining({
                    chat_id: group.id,
                    text: `<a href="tg://user?id=${author.id}">Taras</a> намагався сказати:\n"привіт"`,
                    parse_mode: "HTML",
                    reply_parameters: { message_id: original.message_id },
                }),
            ]);
        },
    );

    test.each(["kz", "kurwa mac", "hello"])("%p is not a trigger", async (text) => {
        const group = await newGroup();
        const original = existingMessage({ chat: group, from: createUser(), text: "ghbdsn" });
        await sendMessage({ chat: group, from: createUser(), text, reply_to_message: original });
        expect(actions()).toEqual([]);
    });

    // BUG?: in /^(,|<)kz(nm)?|cerf|kur*wa$/ the anchors apply only to the first and the last alternative.
    test("the trigger word also works in the middle of a longer word", async () => {
        const group = await newGroup();
        const original = existingMessage({ chat: group, from: createUser(), text: "ghbdsn" });
        await sendMessage({ chat: group, from: createUser(), text: "the scerfs", reply_to_message: original });
        expect(telegram.calls("sendMessage")).toHaveLength(1);
    });

    test("the caption of a photo is fixed too, also in a private chat", async () => {
        const user = createUser();
        const chat = privateChat(user);
        const original = existingMessage({ chat, from: user, caption: "ghbdsn" });
        await sendMessage({ chat, from: user, text: "cerf", reply_to_message: original });
        expect(telegram.payloads("sendMessage")).toMatchObject([{ text: expect.stringContaining('"привіт"') }]);
    });

    test("without a reply, or when the original has no text, the bot stays silent", async () => {
        const group = await newGroup();
        const sticker = existingMessage({ chat: group, from: createUser() });
        await sendMessage({ chat: group, from: createUser(), text: "cerf" });
        await sendMessage({ chat: group, from: createUser(), text: "cerf", reply_to_message: sticker });
        expect(actions()).toEqual([]);
    });

    test("HTML in the name is escaped", async () => {
        const group = await newGroup();
        const author = createUser({ first_name: "<b>Taras</b>", username: "taras_test" });
        const original = existingMessage({ chat: group, from: author, text: "ghbdsn" });
        await sendMessage({ chat: group, from: createUser(), text: "cerf", reply_to_message: original });

        const [{ text }] = telegram.payloads("sendMessage");
        expect(text).toContain("&lt;b&gt;Taras&lt;/b&gt;");
    });

    // BUG?: the condition in getUsernameLink is inverted. People without a username need the tg://user link,
    // but get a link to the profile "undefined".
    test("a user without a username gets a broken link", async () => {
        const group = await newGroup();
        const original = existingMessage({ chat: group, from: createUser(), text: "ghbdsn" });
        await sendMessage({ chat: group, from: createUser(), text: "cerf", reply_to_message: original });
        expect(telegram.payloads("sendMessage")[0].text).toContain('<a href="https://undefined.t.me">Olena</a>');
    });
});

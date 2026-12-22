import { describe, expect, test } from "bun:test";
import {
    createGroup,
    createUser,
    editMessage,
    privateChat,
    sendMessage,
    telegram,
    type IMessageInput,
} from "../../support/bot";
import { createCasListedPerson, gif, photo, sticker, wasDeleted } from "./content";

type IContent = Partial<IMessageInput>;

const kinds: [string, IContent][] = [
    ["a text", { text: "ok" }],
    ["a photo without a caption", photo],
    ["a photo with a caption", { ...photo, caption: "ok" }],
    ["a harmless sticker", sticker("friendly_cats")],
    ["a harmless GIF", gif("harmless")],
    ["a dice", { dice: { emoji: "🎲", value: 3 } } as IContent],
];

describe("the sender is checked whatever the message contains", () => {
    test.each(kinds)("a person listed in CAS is banned for %s", async (_, content) => {
        const person = createCasListedPerson();
        const group = await createGroup({ owner: createUser(), settings: { cas_check: true } });

        const message = await sendMessage({ chat: group, from: person, ...content });

        expect(wasDeleted(message)).toBe(true);
        expect(telegram.payloads("banChatMember")).toEqual([
            { chat_id: group.id, user_id: person.id },
        ]);
    });

    test.each(kinds)("an ordinary member may send %s", async (_, content) => {
        const group = await createGroup({ owner: createUser(), settings: { cas_check: false } });

        await sendMessage({ chat: group, from: createUser(), ...content });

        expect(telegram.calls("deleteMessage")).toEqual([]);
        expect(telegram.calls("banChatMember")).toEqual([]);
        expect(telegram.calls("sendMessage")).toEqual([]);
    });

    test("editing a text or a caption is checked too, a changed photo is not", async () => {
        const listed = createCasListedPerson();
        const group = await createGroup({ owner: createUser(), settings: { cas_check: true } });
        const from = createUser();
        const text = await sendMessage({ chat: group, from, text: "ok" });
        const captioned = await sendMessage({ chat: group, from, ...photo, caption: "ok" });
        const picture = await sendMessage({ chat: group, from, ...photo });

        // The edits arrive from a listed sender, so whatever gets checked is removed.
        await editMessage(text, { from: listed, text: "fine" });
        await editMessage(captioned, { from: listed, caption: "fine" });
        await editMessage(picture, { from: listed });

        expect([text, captioned, picture].map(wasDeleted)).toEqual([true, true, false]);
    });

    test("nobody is checked in a private chat with the bot", async () => {
        const person = createCasListedPerson();

        await sendMessage({ chat: privateChat(person), from: person, text: "ыыы" });

        expect(telegram.calls()).toEqual([]);
    });
});

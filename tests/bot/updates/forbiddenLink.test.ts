import { describe, expect, test } from "bun:test";
import type { MessageEntity } from "@grammyjs/types";
import {
    createGroup,
    createUser,
    editMessage,
    privateChat,
    sendMessage,
    telegram,
} from "../../support/bot";
import { photo, wasDeleted } from "./content";

const FORBIDDEN = "https://opensea.io/collection/trumpbased/overview";
const SETTINGS = { cas_check: false };

/** Telegram marks links with an entity, and the bot relies on it. */
const linkIn = (text: string, url: string): MessageEntity[] => [
    { type: "url", offset: text.indexOf(url), length: url.length },
];

describe("the forbidden NFT collection link", () => {
    test.each([["a member"], ["an admin"]])("%s cannot post it", async (who) => {
        const sender = createUser();
        const group = await createGroup({
            owner: createUser(),
            admins: who === "an admin" ? [sender] : [],
            settings: SETTINGS,
        });
        const text = `look ${FORBIDDEN}`;

        const message = await sendMessage({
            chat: group,
            from: sender,
            text,
            entities: linkIn(text, FORBIDDEN),
        });

        expect(wasDeleted(message)).toBe(true);
        expect(telegram.calls("sendMessage")).toEqual([]);
        expect(telegram.calls("restrictChatMember")).toEqual([]);
    });

    test("it is also found in a caption", async () => {
        const group = await createGroup({ owner: createUser(), settings: SETTINGS });
        const caption = `look ${FORBIDDEN}`;

        const message = await sendMessage({
            chat: group,
            from: createUser(),
            ...photo,
            caption,
            caption_entities: linkIn(caption, FORBIDDEN),
        });

        expect(wasDeleted(message)).toBe(true);
    });

    test("a refusal from Telegram is ignored, nobody is notified", async () => {
        const group = await createGroup({ owner: createUser(), settings: SETTINGS });
        telegram.fail("deleteMessage", {
            code: 400,
            description: "Bad Request: message can't be deleted",
        });

        await sendMessage({
            chat: group,
            from: createUser(),
            text: FORBIDDEN,
            entities: linkIn(FORBIDDEN, FORBIDDEN),
        });

        expect(telegram.calls("deleteMessage")).toHaveLength(1);
        expect(telegram.calls("sendMessage")).toEqual([]);
    });

    test("other links stay, and the rest of such a message is still checked", async () => {
        const url = "https://example.org/collection";
        const group = await createGroup({ owner: createUser(), settings: SETTINGS });
        const [harmless, russian] = [`ok ${url}`, `ыыы ${url}`];

        const kept = await sendMessage({
            chat: group,
            from: createUser(),
            text: harmless,
            entities: linkIn(harmless, url),
        });
        const removed = await sendMessage({
            chat: group,
            from: createUser(),
            text: russian,
            entities: linkIn(russian, url),
        });

        expect(wasDeleted(kept)).toBe(false);
        expect(wasDeleted(removed)).toBe(true);
    });

    test("it cannot be edited into a message either", async () => {
        const group = await createGroup({ owner: createUser(), settings: SETTINGS });
        const message = await sendMessage({ chat: group, from: createUser(), text: "ok" });

        await editMessage(message, { text: FORBIDDEN, entities: linkIn(FORBIDDEN, FORBIDDEN) });

        expect(wasDeleted(message)).toBe(true);
    });

    test("it is allowed in a private chat with the bot", async () => {
        const user = createUser();

        await sendMessage({
            chat: privateChat(user),
            from: user,
            text: FORBIDDEN,
            entities: linkIn(FORBIDDEN, FORBIDDEN),
        });

        expect(telegram.calls()).toEqual([]);
    });
});

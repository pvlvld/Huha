import type { MessageEntity } from "@grammyjs/types";
import { describe, expect, test } from "bun:test";
import { createUser, sendMessage, telegram } from "../../support/bot";
import { chatWith, isDeleted, post, RUSSIAN, sentTo } from "./helpers";
import { HEART_USER_ID } from "../../support/env";

const FILTER_OFF = { ru_letters: false };

/** Emoji the bot put on messages, sorted, because the order of independent requests does not matter. */
const reactions = () =>
    telegram
        .payloads("setMessageReaction")
        .map((payload) => payload.reaction[0].emoji)
        .sort();

describe("known spam links", () => {
    const textLink: MessageEntity = {
        type: "text_link",
        offset: 0,
        length: 4,
        url: "https://t.me/lsr_offical_bot?start=1",
    };
    const url: MessageEntity = { type: "url", offset: 0, length: 49 };

    test.each([
        ["the name of the spam bot", { text: "Тисни @LSR_offical_bot" }],
        ["a hidden link to the spam bot", { text: "Тисни", entities: [textLink] }],
        ["a beacons.ai page", { text: "https://beacons.ai/someone" }],
        ["a caption with a beacons.ai page", { caption: "https://beacons.ai/someone" }],
        [
            "the opensea collection",
            { text: "https://opensea.io/collection/trumpbased/overview", entities: [url] },
        ],
    ])(
        "a message with %s disappears without a reply, even with the filter off",
        async (_, content) => {
            const { group, message } = await post(content, FILTER_OFF);
            expect(isDeleted(message)).toBe(true);
            expect(sentTo(group)).toEqual([]);
        },
    );

    test("an admin's spam is removed too", async () => {
        const admin = createUser();
        const group = await chatWith({ gif: false }, { admins: [admin] });
        const message = await sendMessage({
            chat: group,
            from: admin,
            text: "https://beacons.ai/someone",
        });
        expect(isDeleted(message)).toBe(true);
    });

    test("other pages of the same sites stay", async () => {
        expect(isDeleted((await post("beacons.ai is a site")).message)).toBe(false);
        const text = "https://opensea.io/collection/other/overview";
        expect(
            isDeleted((await post({ text, entities: [{ ...url, length: text.length }] })).message),
        ).toBe(false);
    });

    test("weep.world is removed without a reply, but only where the language filter works", async () => {
        const { group, message } = await post("Дивись weep.world гарно");
        expect(isDeleted(message)).toBe(true);
        expect(sentTo(group)).toEqual([]);
        expect(isDeleted((await post("weep.world", FILTER_OFF)).message)).toBe(false);
    });

    test("weep.world is removed from a caption and in capitals too", async () => {
        expect(isDeleted((await post({ caption: "weep.world" })).message)).toBe(true);
        expect(isDeleted((await post("Weep.World")).message)).toBe(true);
    });
});

describe("reactions", () => {
    test.each(["Смерть русні", "смерть росні!", "СМЕРТЬ РУСНІ."])(
        "«%s» gets a fire",
        async (text) => {
            const { message, group } = await post(text, FILTER_OFF);
            expect(telegram.payloads("setMessageReaction")).toMatchObject([
                {
                    chat_id: group.id,
                    message_id: message.message_id,
                    reaction: [{ type: "emoji", emoji: "🔥" }],
                },
            ]);
            expect(isDeleted(message)).toBe(false);
        },
    );

    test("the phrase inside a longer message gets nothing", async () => {
        await post("Кажуть, смерть русні", FILTER_OFF);
        await post("Смерть русні завтра", FILTER_OFF);
        expect(reactions()).toEqual([]);
    });

    test("a mention of the bot author gets eyes, and a heart when there is nothing else", async () => {
        await post("дякую @test_author", FILTER_OFF);
        expect(reactions()).toEqual(["👀"]);
        telegram.clearCalls();
        await post("@TEST_AUTHOR", FILTER_OFF);
        expect(reactions()).toEqual(["❤", "👀"].sort());
    });

    test("one special user always gets a heart", async () => {
        await post("Добрий вечір", FILTER_OFF, createUser({ id: HEART_USER_ID }));
        expect(reactions()).toEqual(["❤"]);
    });

    test("a failed reaction does not stop the check", async () => {
        telegram.fail("setMessageReaction", {
            code: 400,
            description: "Bad Request: REACTION_INVALID",
        });
        const { message } = await post(`${RUSSIAN} @test_author`);
        expect(telegram.calls("setMessageReaction")).toHaveLength(1);
        expect(isDeleted(message)).toBe(true);
    });
});

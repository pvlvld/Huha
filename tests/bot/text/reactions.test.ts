import { describe, expect, test } from "bun:test";
import { telegram } from "../../support/bot";
import { isDeleted, post, RUSSIAN } from "./helpers";

const FILTER_OFF = { ru_letters: false };

/** Emoji the bot put on messages, sorted, because the order of independent requests does not matter. */
const reactions = () =>
    telegram
        .payloads("setMessageReaction")
        .map((payload) => payload.reaction[0].emoji)
        .sort();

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

    test("another ending of the phrase gets nothing", async () => {
        await post("смерть русніх", FILTER_OFF);
        expect(reactions()).toEqual([]);
    });

    test("the phrase inside a longer message gets nothing", async () => {
        await post("Кажуть, смерть русні", FILTER_OFF);
        await post("Смерть русні завтра", FILTER_OFF);
        expect(reactions()).toEqual([]);
    });

    test("a mention of the bot author gets eyes, and a heart when there is nothing else", async () => {
        await post("дякую @pvlvld", FILTER_OFF);
        expect(reactions()).toEqual(["👀"]);
        telegram.clearCalls();
        await post("@PVLVLD", FILTER_OFF);
        expect(reactions()).toEqual(["❤", "👀"].sort());
    });

    test("a failed reaction does not stop the check", async () => {
        telegram.fail("setMessageReaction", {
            code: 400,
            description: "Bad Request: REACTION_INVALID",
        });
        const { message } = await post(`${RUSSIAN} @pvlvld`);
        expect(telegram.calls("setMessageReaction")).toHaveLength(1);
        expect(isDeleted(message)).toBe(true);
    });
});

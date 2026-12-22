import { describe, expect, test } from "bun:test";
import { caughtWords } from "./helpers";

describe("threshold as a number of words", () => {
    test("the message is removed when the number is reached", async () => {
        const settings = { ru_threshold: 2 };
        expect(await caughtWords("сегодня добре", settings)).toEqual([]);
        expect(await caughtWords("сегодня спасибо", settings)).toEqual(["сегодня", "спасибо"]);
    });

    test("repeating one word does not help to reach it", async () => {
        expect(await caughtWords("сегодня сегодня Сегодня", { ru_threshold: 2 })).toEqual([]);
    });

    test("letters, prepositions and slurs count together", async () => {
        const settings = { ru_threshold: 3, ru_preposition: true, restrict_hohol: true };
        expect(await caughtWords("мыло и хохол", settings)).toEqual(["мыло", "и", "хохол"]);
        expect(await caughtWords("мыло та хохол", settings)).toEqual([]);
    });
});

describe("threshold as a percentage", () => {
    const percent = (ru_threshold: number) =>
        ({ ru_threshold_type: "percent", ru_threshold }) as const;

    test("the message is removed when the share of Russian words reaches it", async () => {
        expect(await caughtWords("сегодня добре", percent(50))).toEqual(["сегодня"]);
        expect(await caughtWords("сегодня добре", percent(51))).toEqual([]);
        expect(await caughtWords("сегодня спасибо", percent(100))).toEqual(["сегодня", "спасибо"]);
    });

    test("repeated words count once on both sides", async () => {
        const text = "сегодня сегодня добре добре добре гарно файно"; // 1 of 4 different words
        expect(await caughtWords(text, percent(25))).toEqual(["сегодня"]);
        expect(await caughtWords(text, percent(26))).toEqual([]);
    });

    test("links, usernames and quotes are not part of the total", async () => {
        const text = '@someone "добре гарно" https://example.com/page сегодня';
        expect(await caughtWords(text, percent(100))).toEqual(["сегодня"]);
    });

    test("a message without words is left alone", async () => {
        expect(await caughtWords("👍 !!!", percent(1))).toEqual([]);
    });
});

import { describe, expect, test } from "bun:test";
import { loadWords } from "../../../src/detection";

const ruWords = loadWords();

describe("the dictionary of Russian words", () => {
    test("has everyday Russian words and their forms", () => {
        const words = ["хорошо", "что", "почему", "спасибо", "если", "только", "сейчас", "самолет"];

        expect(words.filter((word) => !ruWords.has(word))).toEqual([]);
    });

    test("is read to the last line", () => {
        expect(ruWords.has("ящурную")).toBe(true);
    });

    // A false hit deletes somebody's message, so words that Ukrainian has too must stay out.
    test("does not have Ukrainian words, including those spelled the same in Russian", () => {
        const words = [
            "мова",
            "дякую",
            "привіт",
            "добре",
            "так",
            "не",
            "на",
            "вода",
            "рука",
            "ми",
            "вони",
            "дуже",
        ];

        expect(words.filter((word) => ruWords.has(word))).toEqual([]);
    });

    test("finds whole words only", () => {
        expect(ruWords.has("хоро")).toBe(false);
        expect(ruWords.has("хорошо ")).toBe(false);
    });

    test("has no empty word, which the newline at the end of the file would give", () => {
        expect(ruWords.has("")).toBe(false);
    });
});

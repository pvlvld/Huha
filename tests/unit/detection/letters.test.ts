import { describe, expect, test } from "bun:test";
import {
    hasBelarusianLetters,
    hasCzechLetters,
    hasPolishLetters,
    hasRussianLetters,
    hasUkrainianLetters,
} from "../../../src/detection/letters";

describe("letters of each language", () => {
    const has = {
        UK_LETTERS: hasUkrainianLetters,
        RU_LETTERS: hasRussianLetters,
        BEL_LETTERS: hasBelarusianLetters,
        POL_LETTERS: hasPolishLetters,
        CZE_LETTERS: hasCzechLetters,
    };
    const words = {
        UK_LETTERS: ["ірис", "їжак", "єнот", "ґанок"],
        RU_LETTERS: ["рыба", "эхо", "ёлка", "съезд"],
        BEL_LETTERS: ["воўк"],
        POL_LETTERS: ["mąka", "ćma", "ręka", "łapa", "koń", "góra", "środa", "źrebak", "żaba"],
        CZE_LETTERS:
            "pták čaj ďas léto děda místo daň gól řeka škola ťukat útes důl sýr žena".split(" "),
    };

    for (const [language, examples] of Object.entries(words) as [keyof typeof words, string[]][]) {
        test(`${language} recognizes each letter of that alphabet inside a word`, () => {
            expect(examples.filter((word) => !has[language](`так, ${word}!`))).toEqual([]);
        });
    }

    test("letters shared by Ukrainian, Russian and Belarusian say nothing about the language", () => {
        expect(has.UK_LETTERS("мова рыба воўк")).toBe(false);
        expect(has.RU_LETTERS("мова їжак гарно")).toBe(false);
        expect(has.BEL_LETTERS("мова їжак рыба")).toBe(false);
    });

    test("plain Latin text is neither Polish nor Czech", () => {
        expect(has.POL_LETTERS("lazy fox")).toBe(false);
        expect(has.CZE_LETTERS("lazy fox")).toBe(false);
    });

    // Callers lowercase the text first.
    test("capital letters are not recognized", () => {
        expect(has.UK_LETTERS("ЇЖАК")).toBe(false);
        expect(has.RU_LETTERS("РЫБА")).toBe(false);
    });
});

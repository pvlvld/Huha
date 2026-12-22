import { describe, expect, test } from "bun:test";
import { translitToCyrillic as translit } from "../../../src/detection/translit";

const translitToCyrillic = (words: string[]) => words.map(translit);

describe("translitToCyrillic", () => {
    test("turns Russian typed with Latin letters into Cyrillic", () => {
        expect(translitToCyrillic(["privet", "pochemu", "shchuka"])).toEqual([
            "привет",
            "почему",
            "щука",
        ]);
    });

    test("keeps the number and the order of the words", () => {
        expect(translitToCyrillic(["так", "da", "123", "ні"])).toEqual(["так", "да", "123", "ні"]);
        expect(translitToCyrillic([])).toEqual([]);
    });

    test("replaces Greek letters that look like Cyrillic ones, all of them in a word", () => {
        expect(translit("χορορο")).toBe("хороро");
        expect(translit("κοτ")).toBe("кот");
        expect(translit("ωκολα")).toBe("школа");
    });

    test("leaves Cyrillic words alone", () => {
        for (const word of ["щось", "ёлка", "подъезд", "будь-який", "їжак"])
            expect(translit(word)).toBe(word);
    });

    test("joins letters written as a base letter with a separate accent", () => {
        const decomposed = "йод їжак".normalize("NFD").split(" ");
        expect(decomposed[0]).not.toBe("йод");
        expect(translitToCyrillic(decomposed)).toEqual(["йод", "їжак"]);
    });

    test("does not fail on emoji and other scripts", () => {
        expect(translitToCyrillic(["👍", "日本"])).toEqual(["👍", "日本"]);
    });
});

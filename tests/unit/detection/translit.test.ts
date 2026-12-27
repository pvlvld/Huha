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

    test("reads Latin and Armenian letters by their look in a word that has Cyrillic ones", () => {
        expect(translitToCyrillic(["cобaкa", "пpивeт", "хoрoшo", "чтօ"])).toEqual([
            "собака",
            "привет",
            "хорошо",
            "что",
        ]);
        expect(translit("приvet")).toBe("привет"); // "v" looks like nothing: read by sound
    });

    test("keeps reading a Latin word, or a Latin part of a word, by its sound", () => {
        expect(translitToCyrillic(["top", "top-менеджер"])).toEqual(["топ", "топ-менеджер"]);
        expect(translit("по-pусски")).toBe("по-русски");
    });

    test("does not turn a Ukrainian word typed with a Latin i into a Russian one", () => {
        expect(translitToCyrillic(["кiт", "лiс"])).toEqual(["кіт", "ліс"]);
    });

    test("replaces lookalikes of any script, accented and styled ones too", () => {
        expect(translit("χάρτα")).toBe("харта");
        expect(translit("ϲон")).toBe("сон");
        expect(translit("ᴘыᴇ")).toBe("рые");
        expect(translit("ӧкнӧ")).toBe("окно");
        expect(translit("𝐩𝐫𝐢𝐯𝐞𝐭")).toBe("привет");
        expect(translit("ｐｒｉｖｅｔ")).toBe("привет");
    });

    test("reads digits as letters only between Cyrillic ones", () => {
        expect(translitToCyrillic(["хор0ш0", "при4ина", "ра3ный"])).toEqual([
            "хорош0",
            "причина",
            "разный",
        ]);
        for (const word of ["а4", "3м", "6-й", "в2в", "ту-134"]) expect(translit(word)).toBe(word);
    });
});

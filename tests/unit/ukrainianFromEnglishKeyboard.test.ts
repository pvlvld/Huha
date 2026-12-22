import { describe, expect, test } from "bun:test";
import { ukrainianFromEnglishKeyboard } from "../../src/modules/extras/ukrainianFromEnglishKeyboard";

describe("ukrainianFromEnglishKeyboard", () => {
    test("restores Ukrainian text typed with the English layout on", () => {
        expect(ukrainianFromEnglishKeyboard("Ghbdsn? zr cghfdb")).toBe("Привіт? як справи");
    });

    test("maps the keys that are punctuation in English", () => {
        expect(ukrainianFromEnglishKeyboard("'\\][;.,")).toBe("єґїхжюб");
        expect(ukrainianFromEnglishKeyboard('"|}{:><')).toBe("ЄҐЇХЖЮБ");
    });

    test("keeps digits, spaces and text that is already Ukrainian", () => {
        expect(ukrainianFromEnglishKeyboard("12 мова")).toBe("12 мова");
    });
});

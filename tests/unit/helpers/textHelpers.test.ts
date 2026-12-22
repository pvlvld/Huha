import { describe, expect, test } from "bun:test";
import { getCommandRegExp } from "../../../src/helpers/getCommandRegExp";
import isHasLetters from "../../../src/helpers/isHasLangLetters";
import { parseCmdArgs } from "../../../src/helpers/parseCmdArgs";
import { prepareStringForMarkdown } from "../../../src/helpers/prepareStringForMarkdown";

describe("getCommandRegExp", () => {
    test("matches a !command at the start of the text, in any letter case", () => {
        const ban = getCommandRegExp("ban");

        expect(ban.test("!ban 123")).toBe(true);
        expect(ban.test("!BAN")).toBe(true);
        expect(ban.test("ban 123")).toBe(false);
        expect(ban.test("/ban 123")).toBe(false);
        expect(ban.test("please !ban 123")).toBe(false);
        expect(ban.test("hello\n!ban 123")).toBe(false);
    });

    test("matches the whole command name only, in any alphabet", () => {
        const del = getCommandRegExp("del");

        for (const text of ["!delicious", "!delay", "!del_all", "!del2", "!delі", "!del."]) {
            expect(del.test(text)).toBe(false);
        }
        for (const text of ["!del", "!del 5", "!del\nnow", "!DEL\tx"]) expect(del.test(text)).toBe(true);
        expect(getCommandRegExp("t").test("!toggle")).toBe(false);
    });
});

describe("parseCmdArgs", () => {
    test("returns the words after the command, whatever whitespace is between them", () => {
        expect(parseCmdArgs("!toggle  -100123\tgif\nnow")).toEqual(["-100123", "gif", "now"]);
        expect(parseCmdArgs("!toggle")).toEqual([]);
    });

    // BUG?: a trailing space counts as one more, empty argument.
    test("returns an empty argument for a trailing space", () => {
        expect(parseCmdArgs("!leave ")).toEqual([""]);
    });
});

describe("prepareStringForMarkdown", () => {
    test("escapes every underscore, which usernames are full of", () => {
        expect(prepareStringForMarkdown("@some_user_name")).toBe("@some\\_user\\_name");
    });

    // An unpaired "*", "`" or "[" makes Telegram reject the whole report.
    test("escapes the other characters that start Markdown entities", () => {
        expect(prepareStringForMarkdown("*a `b [c] d[")).toBe("\\*a \\`b \\[c] d\\[");
    });

    test("keeps the links of a report working, also next to a stray bracket", () => {
        const link = "[Taras](tg://user?id=1)";
        expect(prepareStringForMarkdown(`${link} [a[b](t.me/c/1)`)).toBe(`${link} \\[a[b](t.me/c/1)`);
    });
});

describe("isHasLetters", () => {
    const words = {
        UK_LETTERS: ["ірис", "їжак", "єнот", "ґанок"],
        RU_LETTERS: ["рыба", "эхо", "ёлка", "съезд"],
        BEL_LETTERS: ["воўк"],
        POL_LETTERS: ["mąka", "ćma", "ręka", "łapa", "koń", "góra", "środa", "źrebak", "żaba"],
        CZE_LETTERS: "pták čaj ďas léto děda místo daň gól řeka škola ťukat útes důl sýr žena".split(" "),
    };

    for (const [language, examples] of Object.entries(words) as [keyof typeof words, string[]][]) {
        test(`${language} recognizes each letter of that alphabet inside a word`, () => {
            expect(examples.filter((word) => !isHasLetters[language](`так, ${word}!`))).toEqual([]);
        });
    }

    test("letters shared by Ukrainian, Russian and Belarusian say nothing about the language", () => {
        expect(isHasLetters.UK_LETTERS("мова рыба воўк")).toBe(false);
        expect(isHasLetters.RU_LETTERS("мова їжак гарно")).toBe(false);
        expect(isHasLetters.BEL_LETTERS("мова їжак рыба")).toBe(false);
    });

    test("plain Latin text is neither Polish nor Czech", () => {
        expect(isHasLetters.POL_LETTERS("lazy fox")).toBe(false);
        expect(isHasLetters.CZE_LETTERS("lazy fox")).toBe(false);
    });

    // Callers lowercase the text first.
    test("capital letters are not recognized", () => {
        expect(isHasLetters.UK_LETTERS("ЇЖАК")).toBe(false);
        expect(isHasLetters.RU_LETTERS("РЫБА")).toBe(false);
    });
});

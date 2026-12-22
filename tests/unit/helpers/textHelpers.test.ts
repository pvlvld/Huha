import { describe, expect, test } from "bun:test";
import { getCommandRegExp } from "../../../src/helpers/getCommandRegExp";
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
        for (const text of ["!del", "!del 5", "!del\nnow", "!DEL\tx"])
            expect(del.test(text)).toBe(true);
        expect(getCommandRegExp("t").test("!toggle")).toBe(false);
    });
});

describe("parseCmdArgs", () => {
    test("returns the words after the command, whatever whitespace is between them", () => {
        expect(parseCmdArgs("!toggle  -100123\tgif\nnow")).toEqual(["-100123", "gif", "now"]);
        expect(parseCmdArgs("!toggle")).toEqual([]);
    });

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
        expect(prepareStringForMarkdown(`${link} [a[b](t.me/c/1)`)).toBe(
            `${link} \\[a[b](t.me/c/1)`,
        );
    });
});

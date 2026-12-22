import { describe, expect, test } from "bun:test";
import Escape from "../../../src/utils/escape";
import getUserNameLink from "../../../src/utils/getUsernameLink";

describe("Escape", () => {
    test("html turns markup into plain text", () => {
        expect(Escape.html(`<a href="x">A & B</a>`)).toBe("&lt;a href=&quot;x&quot;&gt;A &amp; B&lt;/a&gt;");
    });

    test("html escapes text that is already escaped once more, so it is shown as it was typed", () => {
        expect(Escape.html("&lt;")).toBe("&amp;lt;");
    });

    test("markdownV1 escapes only the characters that start an entity", () => {
        expect(Escape.markdownV1("_a_ *b* `c` [d](e) 1.5 - x!")).toBe("\\_a\\_ \\*b\\* \\`c\\` \\[d](e) 1.5 - x!");
    });

    test("markdownV2 escapes every character Telegram reserves", () => {
        // The list from https://core.telegram.org/bots/api#markdownv2-style, and the backslash itself.
        for (const char of "_*[]()~`>#+-=|{}.!\\") expect(Escape.markdownV2(`a${char}b`)).toBe(`a\\${char}b`);
        expect(Escape.markdownV2("Привіт, 5 $")).toBe("Привіт, 5 $");
    });
});

describe("getUserNameLink", () => {
    test("links the escaped name of a user with a username by id", () => {
        expect(getUserNameLink.html("<Taras>", "someone", 42)).toBe(`<a href="tg://user?id=42">&lt;Taras&gt;</a>`);
        expect(getUserNameLink.markdown("Taras_K", "someone", 42)).toBe("[Taras\\_K](tg://user?id=42)");
    });

    // BUG?: the two kinds of links are swapped. Without a username the link leads to https://undefined.t.me,
    // although the id is known, and an existing username is never used for a link.
    test("links a user without a username to a page that does not exist", () => {
        expect(getUserNameLink.html("Taras", undefined, 42)).toBe(`<a href="https://undefined.t.me">Taras</a>`);
        expect(getUserNameLink.markdown("Taras", null, 42)).toBe("[Taras](https://null.t.me)");
        // A missing username may be stored in the database as the text "null".
        expect(getUserNameLink.html("Taras", "null", 42)).toBe(`<a href="https://null.t.me">Taras</a>`);
    });
});

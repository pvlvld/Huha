import { describe, expect, test } from "bun:test";
import Escape from "../../../src/core/escape";
import { userLink } from "../../../src/core/user-link";

describe("Escape", () => {
    test("html turns markup into plain text", () => {
        expect(Escape.html(`<a href="x">A & B</a>`)).toBe(
            "&lt;a href=&quot;x&quot;&gt;A &amp; B&lt;/a&gt;",
        );
    });

    test("html escapes text that is already escaped once more, so it is shown as it was typed", () => {
        expect(Escape.html("&lt;")).toBe("&amp;lt;");
    });

    test("markdownV1 escapes only the characters that start an entity", () => {
        expect(Escape.markdownV1("_a_ *b* `c` [d](e) 1.5 - x!")).toBe(
            "\\_a\\_ \\*b\\* \\`c\\` \\[d](e) 1.5 - x!",
        );
    });

    test("markdownV2 escapes every character Telegram reserves", () => {
        // The list from https://core.telegram.org/bots/api#markdownv2-style, and the backslash itself.
        for (const char of "_*[]()~`>#+-=|{}.!\\")
            expect(Escape.markdownV2(`a${char}b`)).toBe(`a\\${char}b`);
        expect(Escape.markdownV2("Привіт, 5 $")).toBe("Привіт, 5 $");
    });
});

describe("userLink", () => {
    test("links the escaped name of a user by id", () => {
        expect(userLink.html("<Taras>", 42)).toBe(`<a href="tg://user?id=42">&lt;Taras&gt;</a>`);
        expect(userLink.markdown("Taras_K", 42)).toBe("[Taras_K](tg://user?id=42)");
        expect(userLink.markdown("a]b", 42)).toBe("[a](tg://user?id=42)][b](tg://user?id=42)");
    });

    test("leaves a plain name as it is", () => {
        expect(userLink.html("Taras", 42)).toBe(`<a href="tg://user?id=42">Taras</a>`);
        expect(userLink.markdown("Taras", 42)).toBe("[Taras](tg://user?id=42)");
    });
});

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
});

describe("userLink", () => {
    test("links the escaped name of a user by id", () => {
        expect(userLink.html("<Taras>", 42)).toBe(`<a href="tg://user?id=42">&lt;Taras&gt;</a>`);
    });

    test("leaves a plain name as it is", () => {
        expect(userLink.html("Taras", 42)).toBe(`<a href="tg://user?id=42">Taras</a>`);
    });
});

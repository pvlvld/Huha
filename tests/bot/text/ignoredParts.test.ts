import { describe, expect, test } from "bun:test";
import { caughtWords } from "./helpers";

describe("links", () => {
    test.each([
        "https://example.com/сегодня",
        "http://example.com/?q=сегодня&page=2#спасибо",
        "HTTPS://EXAMPLE.COM/СЕГОДНЯ",
        "www.example.com/сегодня",
        "t.me/сегодня",
        "(https://example.com/сегодня)",
    ])("words inside %s are not checked", async (link) => {
        expect(await caughtWords(`дивись ${link} гарно`)).toEqual([]);
    });

    test("transliterated words inside a link are not checked", async () => {
        expect(
            await caughtWords("ось https://example.com/?q=segodnya", { ru_translit: true }),
        ).toEqual([]);
    });

    test("a link ends at the next space or line break", async () => {
        expect(await caughtWords("https://example.com/a сегодня")).toEqual(["сегодня"]);
        expect(await caughtWords("https://example.com/a\nсегодня")).toEqual(["сегодня"]);
    });

    test("an address without a protocol or www is ordinary text", async () => {
        expect(await caughtWords("example.com/сегодня")).toEqual(["сегодня"]);
    });
});

describe("usernames and programming languages", () => {
    test("a Latin @username is not checked", async () => {
        expect(await caughtWords("@segodnya привіт", { ru_translit: true })).toEqual([]);
        expect(await caughtWords("segodnya привіт", { ru_translit: true })).toEqual(["сегодня"]);
    });

    test("a Cyrillic word after @ is still checked", async () => {
        expect(await caughtWords("@сегодня")).toEqual(["сегодня"]);
    });

    test.each(["С#", "с#", "С++", "с++"])(
        "%s with a Cyrillic letter is not a Russian preposition",
        async (name) => {
            expect(await caughtWords(`пишу на ${name} щодня`, { ru_preposition: true })).toEqual(
                [],
            );
        },
    );
});

describe("quotes (ignore_quoted)", () => {
    test.each([
        ["straight quotes", 'він сказав "сегодня" і пішов'],
        ["guillemets", "він сказав «сегодня» і пішов"],
        ["nested guillemets", "він сказав «перше «сегодня» спасибо» і пішов"],
        ["doubled quotes inside a quote", 'він сказав "ось ""сегодня"" спасибо" і пішов'],
        ["a quote over several lines", 'він сказав "сегодня\nспасибо" і пішов'],
        ["the whole message", "«сегодня»"],
    ])("skips %s, unless the setting is off", async (_, text) => {
        expect(await caughtWords(text)).toEqual([]);
        expect(await caughtWords(text, { ignore_quoted: false })).toContain("сегодня");
    });

    test("text between two quotes is checked", async () => {
        expect(await caughtWords("«добре» сегодня «гарно»")).toEqual(["сегодня"]);
        expect(await caughtWords('"добре" сегодня "гарно"')).toEqual(["сегодня"]);
    });

    test("a quote that is never closed is checked", async () => {
        expect(await caughtWords('"сегодня гарно')).toEqual(["сегодня"]);
        expect(await caughtWords("«сегодня гарно")).toEqual(["сегодня"]);
    });
});

describe("unusual spaces", () => {
    // U+1160 counts as a letter in Unicode, so without special care it glues two words into one.
    test.each([
        ["Hangul filler", "\u1160"],
        ["ideographic space", "\u3000"],
        ["hair space", "\u200a"],
        ["em quad", "\u2001"],
    ])("a %s separates words", async (_, space) => {
        expect(await caughtWords(`добре${space}сегодня`)).toEqual(["сегодня"]);
    });
});

describe("messages with letters of other languages", () => {
    test.each([
        ["Ukrainian", "ignore_ua_letters", "ії сегодня"],
        ["Belarusian", "ignore_bel_letters", "ў сегодня"],
        ["Polish", "ignore_pol_letters", "łąka сегодня"],
        ["Czech", "ignore_cze_letters", "řeka сегодня"],
    ] as const)(
        "%s letters excuse the whole message only when %s is on",
        async (_, setting, text) => {
            expect(await caughtWords(text)).toEqual(["сегодня"]);
            expect(await caughtWords(text, { [setting]: true })).toEqual([]);
            expect(await caughtWords("добре сегодня", { [setting]: true })).toEqual(["сегодня"]);
        },
    );

    test("letters inside a skipped quote do not excuse the rest", async () => {
        const text = "«її» сегодня";
        expect(await caughtWords(text, { ignore_ua_letters: true })).toEqual(["сегодня"]);
        expect(await caughtWords(text, { ignore_ua_letters: true, ignore_quoted: false })).toEqual(
            [],
        );
    });
});

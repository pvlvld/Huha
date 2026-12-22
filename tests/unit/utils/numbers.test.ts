import { describe, expect, test } from "bun:test";
import { getRandomInRange } from "../../../src/modules/moderation/getRandomInRange";
import numberRangeLimiter from "../../../src/modules/chat-settings/numberRangeLimiter";
import { stringify } from "../../../src/core/stringify";

describe("numberRangeLimiter", () => {
    test("moves a number outside the range to the nearest end and keeps the rest", () => {
        const limited = [-5, 0, 1, 50, 100, 101, Infinity].map((n) =>
            numberRangeLimiter(n, 1, 100),
        );

        expect(limited).toEqual([1, 1, 1, 50, 100, 100, 100]);
    });

    // Conversations convert user input with Number(), so they have to reject text themselves.
    test("does not replace NaN", () => {
        expect(numberRangeLimiter(NaN, 1, 100)).toBeNaN();
    });
});

describe("getRandomInRange", () => {
    test("returns every whole number of the range, both ends included, and nothing else", () => {
        const seen = new Set(Array.from({ length: 2000 }, () => getRandomInRange(2, 5)));

        expect([...seen].sort()).toEqual([2, 3, 4, 5]);
    });

    test("returns the only number of a range of one, e.g. the index in a list with one reply", () => {
        expect(getRandomInRange(0, 0)).toBe(0);
    });
});

describe("stringify", () => {
    test("writes ids of type bigint as strings without losing digits, also in nested objects", () => {
        const text = stringify({
            id: -1001234567890123456n,
            admins: [{ id: 9007199254740993n, name: "Taras" }],
        });

        expect(JSON.parse(text)).toEqual({
            id: "-1001234567890123456",
            admins: [{ id: "9007199254740993", name: "Taras" }],
        });
    });
});

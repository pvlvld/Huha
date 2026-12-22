import { describe, expect, test } from "bun:test";
import type { Message } from "@grammyjs/types";
import { getMessageText } from "../../../src/core/message-text";

const text = (fields: object) => getMessageText(fields as Message);

describe("getMessageText", () => {
    test("is the text or the caption", () => {
        expect(text({ text: "a" })).toBe("a");
        expect(text({ caption: "b" })).toBe("b");
    });

    test("is undefined when the sender wrote nothing", () => {
        expect(getMessageText(undefined)).toBeUndefined();
        expect(text({ sticker: {} })).toBeUndefined();
        expect(text({ rich_message: { blocks: [{ type: "divider" }] } })).toBeUndefined();
    });

    test("of a poll: question, description, options, explanation", () => {
        const poll = {
            question: "Q",
            description: "D",
            options: [{ text: "one" }, { text: "two" }],
            explanation: "E",
        };
        expect(text({ poll })).toBe("Q\nD\none\ntwo\nE");
        expect(text({ poll: { question: "Q", options: [] } })).toBe("Q");
    });

    test("of a checklist: title and tasks", () => {
        const checklist = { title: "T", tasks: [{ text: "one" }, { text: "two" }] };
        expect(text({ checklist })).toBe("T\none\ntwo");
    });

    test("of a rich message: all nested text, with split words joined", () => {
        const blocks = [
            { type: "heading", size: 1, text: "Head" },
            { type: "paragraph", text: ["sp", { type: "bold", text: ["l", "it"] }] },
            {
                type: "list",
                items: [{ label: "1.", blocks: [{ type: "paragraph", text: "item" }] }],
            },
            {
                type: "blockquote",
                blocks: [{ type: "footer", text: "quoted block" }],
                credit: "author",
            },
            { type: "details", summary: "more", blocks: [{ type: "pre", text: "code" }] },
            {
                type: "table",
                cells: [[{ text: "cell" }, {}]],
                caption: { type: "italic", text: "table" },
            },
            { type: "photo", photo: [], caption: { text: "under", credit: "by" } },
            { type: "mathematical_expression", expression: "x^2" },
            { type: "buttons", buttons: [{ text: "press", url: "https://example.com" }] },
            {
                type: "paragraph",
                text: [
                    { type: "custom_emoji", custom_emoji_id: "1", alternative_text: "*" },
                    { type: "button", button: { text: "inline", callback_data: "x" } },
                    { type: "anchor", name: "hidden" },
                ],
            },
        ];
        expect(text({ rich_message: { blocks } })).toBe(
            "Head\nsplit\nitem\nquoted block\nauthor\nmore\ncode\ncell\ntable\nunder\nby\nx^2\npress\n*inline",
        );
    });

    test("leaves out somebody else's words", () => {
        const others = {
            quote: { text: "q" },
            external_reply: { poll: { question: "Q", options: [] } },
            reply_to_message: { text: "r" },
        };
        expect(text(others)).toBeUndefined();
        expect(text({ ...others, text: "own" })).toBe("own");
    });
});

import { describe, expect, test } from "bun:test";
import { parseFormatted } from "../../support/formatting";

const REFUSED = "Bad Request: can't parse entities";

describe("legacy Markdown", () => {
    test("reads entities and links", () => {
        expect(parseFormatted("*a* _b_ `c_` [d*](tg://user?id=1) ```\n_```", "Markdown")).toEqual({
            text: "a b c_ d* \n_",
            links: ["tg://user?id=1"],
        });
    });

    test("an escaped character is text", () => {
        expect(parseFormatted("a\\_b \\* \\` \\[", "Markdown").text).toBe("a_b * ` [");
    });

    test.each(["a_b", "2*2", "`code", "[link", "```\ncode`"])("refuses %p", (text) => {
        expect(() => parseFormatted(text, "Markdown")).toThrow(REFUSED);
    });
});

describe("HTML", () => {
    test("reads tags, entities and links", () => {
        const source =
            '<b>a <i>b</i></b> &lt;&gt;&amp;&quot;&#65;&#x42; <a href="x?a&amp;b">c</a> ' +
            '<pre><code class="language-js">d</code></pre> <blockquote expandable>e</blockquote>';
        expect(parseFormatted(source, "HTML")).toEqual({
            text: 'a b <>&"AB c d e',
            links: ["x?a&b"],
        });
    });

    test("a bare & or > is text, as Telegram reads it", () => {
        expect(parseFormatted("1 > 0 & &nbsp;", "HTML").text).toBe("1 > 0 & &nbsp;");
    });

    test.each([
        "1 < 2",
        "<div>a</div>",
        "<span>a</span>",
        "<a>a</a>",
        "<b>a",
        "a</b>",
        "<b><i>a</b></i>",
        "<code><b>a</b></code>",
        '<a href="x"><a href="y">a</a></a>',
    ])("refuses %p", (text) => {
        expect(() => parseFormatted(text, "HTML")).toThrow(REFUSED);
    });
});

test("without a parse mode anything goes", () => {
    expect(parseFormatted("<_*", undefined).text).toBe("<_*");
});

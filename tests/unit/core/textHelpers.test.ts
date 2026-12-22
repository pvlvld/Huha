import { describe, expect, test } from "bun:test";
import { bangCommands } from "../../../src/core/commands";
import { parseCmdArgs } from "../../../src/core/parse-cmd-args";
import { prepareStringForMarkdown } from "../../../src/core/prepare-string-for-markdown";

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

describe("bangCommands", () => {
    const runs = async (name: string, text: string, allowed = true) => {
        let ran = false;
        let passed = false;
        const command = bangCommands(() => allowed, { [name]: () => void (ran = true) });
        await command({ message: { text } } as never, async () => void (passed = true));
        expect(passed).toBe(!ran);
        return ran;
    };

    test.each([
        ["ban", "!ban 123"],
        ["ban", "!BAN"],
        ["del", "!del"],
        ["del", "!del 5"],
        ["del", "!del\nnow"],
        ["del", "!DEL\tx"],
        ["setLocaleBotName", "!setLocaleBotName"],
        ["setLocaleBotName", "!SETLOCALEBOTNAME uk"],
        ["setLocaleBotName", "!setLocaleBotName\nuk"],
        ["setLocaleBotName", "!setLocaleBotName\u00a0uk"],
    ])("!%s runs on %j", async (name, text) => {
        expect(await runs(name, text)).toBe(true);
    });

    // A !command at the start of the text, and the whole name only, in any alphabet.
    test.each([
        ["ban", "ban 123"],
        ["ban", "/ban 123"],
        ["ban", "please !ban 123"],
        ["ban", "hello\n!ban 123"],
        ["del", "!delicious"],
        ["del", "!delay"],
        ["del", "!del_all"],
        ["del", "!del2"],
        ["del", "!delі"],
        ["del", "!del."],
        ["t", "!toggle"],
        ["setLocaleBotName", "!setLocaleBotNames"],
        ["setLocaleBotName", "!setLocaleBotName,"],
        ["setLocaleBotName", " !setLocaleBotName"],
        ["setLocaleBotName", "setLocaleBotName"],
        ["setLocaleBotName", "!"],
        ["setLocaleBotName", ""],
    ])("!%s does not run on %j", async (name, text) => {
        expect(await runs(name, text)).toBe(false);
    });

    test("passes on whoever may not use the command", async () => {
        expect(await runs("ban", "!ban", false)).toBe(false);
    });
});

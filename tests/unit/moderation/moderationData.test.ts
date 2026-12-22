import { expect, test } from "bun:test";
import { parseList } from "../../../src/modules/moderation/blocklists.repository";
import { extractMetadata } from "../../../src/modules/moderation/warning-metadata";

test("a blocklist line is one entry, without its comment", () => {
    const list = "# title\nfirst #raid\n\n second_by_bot \nfirst\n";
    expect([...parseList(list)]).toEqual(["first", "second_by_bot"]);
});

test("the metadata of warnings already sent can still be read", () => {
    const url = "https://t.me/meta?uid=-1003?mid=42";
    const entities = [{ type: "text_link" as const, offset: 0, length: 1, url }];
    const warning = {
        message_id: 1,
        date: 0,
        chat: { id: 1, type: "private" as const, first_name: "a" },
    };
    expect(extractMetadata({ ...warning, text: ".", entities })).toEqual({ uid: -1003, mid: 42 });
    expect(extractMetadata({ ...warning, text: "." })).toBeUndefined();
});

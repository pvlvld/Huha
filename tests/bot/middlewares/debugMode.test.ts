import { afterAll, expect, spyOn, test } from "bun:test";

// The source decides at import time whether to time every update, so the variable has to be set first.
const before = process.env.DEBUG;
process.env.DEBUG = "true";
const { createGroup, createUser, sendMessage } = await import("../../support/bot");
const { BLOCKED_STICKER_SET, sticker, wasDeleted } = await import("../updates/content");

afterAll(() => {
    process.env.DEBUG = before;
});

test("with DEBUG=true the time spent on each update is logged, and updates are handled as usual", async () => {
    const group = await createGroup({ owner: createUser(), settings: { cas_check: false } });
    const log = spyOn(console, "log").mockImplementation(() => {});

    const message = await sendMessage({
        chat: group,
        from: createUser(),
        ...sticker(BLOCKED_STICKER_SET),
    });
    const lines = log.mock.calls.map(String);
    log.mockRestore();

    expect(wasDeleted(message)).toBe(true);
    expect(lines.filter((line) => /^Response time: \d+(\.\d+)? ms$/.test(line))).toHaveLength(1);
});

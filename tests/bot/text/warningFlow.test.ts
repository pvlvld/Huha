/** The warning goes first, then the message is deleted: whatever happens to the warning. */
import { afterEach, beforeEach, describe, expect, jest, test } from "bun:test";
import { bot, createUser, sendMessage, settle, telegram } from "../../support/bot";
import type { IApiError } from "../../support/telegram";
import { stubHttp } from "../../support/network";
import { chatWith, isDeleted, RUSSIAN, sentTo } from "./helpers";

const GOOGLE = "https://translate.google.com/translate_a/";
const PEREVOD = "https://perevod.i.ua/";
const never = () => new Promise<Response>(() => {});

/** While set, the next warnings are not sent until it is called. */
let held: (() => void)[] | undefined;
bot.api.config.use(async (prev, method, payload, signal) => {
    if (method === "sendMessage" && held && "reply_to_message_id" in payload) {
        await new Promise<void>((release) => held!.push(release));
    }
    return prev(method, payload, signal);
});

beforeEach(() => void jest.useFakeTimers());
afterEach(() => void (held = undefined));

async function pass(ms: number) {
    jest.advanceTimersByTime(ms);
    await settle();
}

async function write(settings: Parameters<typeof chatWith>[0] = {}, sendError?: IApiError) {
    const group = await chatWith({ moderation_buttons: false, ...settings });
    // Only the call to the group: the report to the bot owner is a message too.
    if (sendError) telegram.fail("sendMessage", sendError, 1, group.id);
    const message = await sendMessage({ chat: group, from: createUser(), text: RUSSIAN });
    return { group, message };
}

const deletions = () => telegram.payloads("deleteMessage");

describe.each([true, false])("moderation buttons: %p", (moderation_buttons) => {
    test("a hanging send holds the message for 3 seconds, and a late warning still removes itself", async () => {
        held = [];
        const { group, message } = await write({ moderation_buttons, reply_ttl: 30 });

        await pass(2999);
        expect(isDeleted(message)).toBe(false);
        await pass(1);
        expect(isDeleted(message)).toBe(true);

        held.forEach((release) => release());
        await settle();
        expect(sentTo(group)).toHaveLength(1);
        expect(sentTo(group)[0].allow_sending_without_reply).toBe(true);
        await pass(30_000);
        expect(deletions()).toHaveLength(2);
    });

    test("a warning that cannot be sent does not keep the message", async () => {
        const { group, message } = await write(
            { moderation_buttons },
            { code: 400, description: "Bad Request: chat not found" },
        );

        expect(sentTo(group)).toHaveLength(1);

        expect(isDeleted(message)).toBe(true);
    });
});

test("after a flood error the messages are still deleted during the pause", async () => {
    const group = await chatWith({});
    const from = createUser();
    const flood = { code: 429, description: "Too Many Requests", retryAfter: 60 };
    telegram.fail("sendMessage", flood, 1, group.id);

    const first = await sendMessage({ chat: group, from, text: RUSSIAN });
    const second = await sendMessage({ chat: group, from, text: RUSSIAN });

    expect(isDeleted(first)).toBe(true);
    expect(isDeleted(second)).toBe(true);
    expect(sentTo(group)).toHaveLength(1);
});

test("a hanging translation gives way to the link, and the warning still precedes the deletion", async () => {
    stubHttp(GOOGLE, never);
    const { group, message } = await write({ reply_msg: ["[%REASON_UK%]"] });

    await pass(1999);
    expect(isDeleted(message)).toBe(false);
    expect(sentTo(group)).toHaveLength(0);
    await pass(1);

    expect(sentTo(group)[0].text).toContain("https://translate.google.com/?sl=ru&tl=uk");
    expect(isDeleted(message)).toBe(true);
    const order = telegram.calls().map((call) => call.method);
    expect(order.lastIndexOf("sendMessage")).toBeLessThan(order.indexOf("deleteMessage"));
});

test("translation and sending share one limit of 3 seconds", async () => {
    stubHttp(GOOGLE, never);
    held = [];
    const { message } = await write({ reply_msg: ["%REASON_UK%"] });

    await pass(2000);
    expect(held).toHaveLength(1);
    await pass(999);
    expect(isDeleted(message)).toBe(false);
    await pass(1);
    expect(isDeleted(message)).toBe(true);
});

test("a failed translation still warns and deletes", async () => {
    stubHttp(GOOGLE, () => new Response("", { status: 500 }));
    stubHttp(PEREVOD, () => new Response("<html></html>"));

    const { group, message } = await write({ reply_msg: ["%REASON_UK%"] });

    expect(sentTo(group)[0].text).toContain("https://translate.google.com/?sl=ru&tl=uk");
    expect(isDeleted(message)).toBe(true);
});

test("without replies the message is deleted at once", async () => {
    const { message } = await write({ reply_send: false });

    expect(isDeleted(message)).toBe(true);
});

test("with deletion off, a warning stays a warning", async () => {
    const { group, message } = await write({ ru_remove: false });

    expect(isDeleted(message)).toBe(false);
    expect(sentTo(group)).toHaveLength(1);
});

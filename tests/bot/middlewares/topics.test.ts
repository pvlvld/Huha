import { describe, expect, test } from "bun:test";
import { botOwner, createGroup, createUser, sendMessage, telegram } from "../../support/bot";
import type { IPayload } from "../../support/telegram";

const TOPIC = { message_thread_id: 77, is_topic_message: true } as const;
const SETTINGS = { cas_check: false };

const threadOf = (call: IPayload) => call.message_thread_id;

describe("chats with topics", () => {
    test("the bot answers in the topic where it was asked", async () => {
        const user = createUser();
        const group = await createGroup({ admins: [user], settings: SETTINGS });

        await sendMessage({ chat: group, from: user, text: "/settings", ...TOPIC });

        expect(telegram.payloads("sendMessage")).toEqual([
            expect.objectContaining({ chat_id: group.id, message_thread_id: 77 }),
        ]);
    });

    test("the next message, from another topic or from none, is answered in its own place", async () => {
        const user = createUser();
        const group = await createGroup({ admins: [user], settings: SETTINGS });

        await sendMessage({ chat: group, from: user, text: "/settings", ...TOPIC });
        await sendMessage({
            chat: group,
            from: user,
            text: "/settings",
            ...TOPIC,
            message_thread_id: 78,
        });
        await sendMessage({ chat: group, from: user, text: "/settings" });

        expect(telegram.payloads("sendMessage").map(threadOf)).toEqual([77, 78, undefined]);
    });

    test("a thread of replies in a chat without topics is not a topic", async () => {
        const user = createUser();
        const group = await createGroup({ admins: [user], settings: SETTINGS });

        await sendMessage({ chat: group, from: user, text: "/settings", message_thread_id: 77 });

        const [answer] = telegram.payloads("sendMessage");
        expect(answer).not.toHaveProperty("message_thread_id");
    });

    test("the explanation of a deletion goes to the topic, the copy for the bot owner does not", async () => {
        const group = await createGroup({ owner: createUser(), settings: SETTINGS });

        await sendMessage({ chat: group, from: createUser(), text: "ыыы", ...TOPIC });

        const sent = telegram.payloads("sendMessage");
        expect(sent.filter((call) => call.chat_id === group.id).map(threadOf)).toEqual([77]);
        expect(sent.filter((call) => call.chat_id === botOwner.id).map(threadOf)).toEqual([
            undefined,
        ]);
        expect(telegram.payloads("deleteMessage").map(threadOf)).toEqual([undefined]);
    });

    // The list of methods contains "forwardMessage " with a trailing space, so forwards never get a topic
    // and land in the general one.
    test("a message forwarded into the same chat leaves the topic", async () => {
        const group = await createGroup({ owner: createUser(), settings: SETTINGS });
        const original = await sendMessage({ chat: group, from: botOwner, text: "ok", ...TOPIC });

        await sendMessage({
            chat: group,
            from: botOwner,
            text: `!hforward ${group.id}`,
            reply_to_message: original as never,
            ...TOPIC,
        });

        const [forward] = telegram.payloads("forwardMessage");
        expect(forward).toMatchObject({
            chat_id: String(group.id),
            message_id: original.message_id,
        });
        expect(forward).not.toHaveProperty("message_thread_id");
    });

    test("a message forwarded to another chat does not take the topic along", async () => {
        const group = await createGroup({ owner: createUser(), settings: SETTINGS });
        const target = await createGroup({ owner: createUser(), settings: SETTINGS });
        const original = await sendMessage({ chat: group, from: botOwner, text: "ok", ...TOPIC });

        await sendMessage({
            chat: group,
            from: botOwner,
            text: `!hforward ${target.id}`,
            reply_to_message: original as never,
            ...TOPIC,
        });

        const [forward] = telegram.payloads("forwardMessage");
        expect(forward).toMatchObject({ chat_id: String(target.id), from_chat_id: group.id });
        expect(forward).not.toHaveProperty("message_thread_id");
    });
});

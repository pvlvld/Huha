import type { User } from "@grammyjs/types";
import { describe, expect, jest, setSystemTime, test } from "bun:test";
import {
    botOwner,
    createUser,
    editMessage,
    sendMessage,
    settle,
    telegram,
    type IGroup,
    type IMessageInput,
} from "../../support/bot";
import { chatWith, isDeleted, RUSSIAN, sentTo, UKRAINIAN } from "./helpers";

const SLOW = { slow_mode: true, slow_mode_minutes: 5 };
const MINUTE = 60_000;
const photo = [{ file_id: "photo", file_unique_id: "photo", width: 10, height: 10 }];

/** Sends the messages one after another and tells which of them were removed. */
async function removedOf(
    group: IGroup,
    from: User,
    contents: Omit<IMessageInput, "chat" | "from">[],
) {
    const result: boolean[] = [];
    for (const content of contents)
        result.push(isDeleted(await sendMessage({ chat: group, from, ...content })));
    return result;
}
const text = { text: UKRAINIAN };

describe("slow mode", () => {
    test("a member's second message within the delay is removed with a notice", async () => {
        const group = await chatWith(SLOW);
        expect(await removedOf(group, createUser(), [text, text])).toEqual([false, true]);

        expect(sentTo(group)).toHaveLength(1);
        expect(sentTo(group)[0].text).toContain("зачекайте");
        expect(sentTo(group)[0].text).toContain("5 хвилин");
    });

    test("a member may write again when the delay is over", async () => {
        const group = await chatWith(SLOW);
        const user = createUser();
        const start = Date.now();
        await sendMessage({ chat: group, from: user, ...text });

        setSystemTime(start + 4.9 * MINUTE);
        expect(await removedOf(group, user, [text])).toEqual([true]);
        setSystemTime(start + 5.1 * MINUTE); // the removed message did not start the delay again
        expect(await removedOf(group, user, [text, text])).toEqual([false, true]);
    });

    test("the delay is separate for every member and every chat", async () => {
        const [group, otherGroup] = [await chatWith(SLOW), await chatWith(SLOW)];
        const user = createUser();
        expect(await removedOf(group, user, [text])).toEqual([false]);
        expect(await removedOf(group, createUser(), [text])).toEqual([false]);
        expect(await removedOf(otherGroup, user, [text])).toEqual([false]);
    });

    test("messages without text count too", async () => {
        const group = await chatWith(SLOW);
        const voice = { voice: { file_id: "voice", file_unique_id: "voice", duration: 3 } };
        expect(await removedOf(group, createUser(), [voice, { photo }, text])).toEqual([
            false,
            true,
            true,
        ]);
    });

    test("a message removed as Russian does not start the delay", async () => {
        const group = await chatWith(SLOW);
        expect(await removedOf(group, createUser(), [{ text: RUSSIAN }, text])).toEqual([
            true,
            false,
        ]);
    });

    test("does not apply to admins and the bot owner, even with ignore_admins off", async () => {
        const [owner, admin] = [createUser(), createUser()];
        const group = await chatWith({ ...SLOW, ignore_admins: false }, { owner, admins: [admin] });
        for (const user of [owner, admin, botOwner]) {
            expect(await removedOf(group, user, [text, text])).toEqual([false, false]);
        }
    });

    test.each([
        ["switched off", { slow_mode: false, slow_mode_minutes: 5 }],
        ["set to zero minutes", { slow_mode: true, slow_mode_minutes: 0 }],
    ])("does nothing when it is %s", async (_, settings) => {
        const group = await chatWith(settings);
        expect(await removedOf(group, createUser(), [text, text])).toEqual([false, false]);
    });

    test("works silently when notices are off", async () => {
        const group = await chatWith({ ...SLOW, slow_mode_notification: false });
        expect(await removedOf(group, createUser(), [text, text])).toEqual([false, true]);
        expect(sentTo(group)).toEqual([]);
    });

    test("the notice disappears after 3.5 seconds", async () => {
        jest.useFakeTimers();
        const group = await chatWith(SLOW);
        await removedOf(group, createUser(), [text, text]);
        const notice = telegram.lastBotMessage(group.id);

        jest.advanceTimersByTime(3_400);
        await settle();
        expect(isDeleted(notice)).toBe(false);
        jest.advanceTimersByTime(100);
        await settle();
        expect(isDeleted(notice)).toBe(true);
    });

    test("a notice that cannot be sent changes nothing else", async () => {
        jest.useFakeTimers();
        const group = await chatWith(SLOW);
        telegram.fail(
            "sendMessage",
            { code: 400, description: "Bad Request: not enough rights" },
            1,
            group.id,
        );
        expect(await removedOf(group, createUser(), [text, text])).toEqual([false, true]);

        jest.advanceTimersByTime(3_500);
        await settle();
        expect(telegram.calls("deleteMessage")).toHaveLength(1); // the member's message only
    });

    test("editing a message within the delay leaves it alone", async () => {
        const group = await chatWith(SLOW);
        const message = await sendMessage({ chat: group, from: createUser(), ...text });
        await editMessage(message, { text: `${UKRAINIAN} Все добре?` });
        expect(isDeleted(message)).toBe(false);
        expect(sentTo(group)).toEqual([]);
    });

    test("an edit after the delay does not start a new one", async () => {
        const group = await chatWith(SLOW);
        const user = createUser();
        const start = Date.now();
        const message = await sendMessage({ chat: group, from: user, ...text });

        setSystemTime(start + 6 * MINUTE);
        await editMessage(message, { text: `${UKRAINIAN} Все добре?` });

        expect(await removedOf(group, user, [text])).toEqual([false]);
    });

    test("an album counts as one message", async () => {
        const group = await chatWith(SLOW);
        const user = createUser();
        const item = { photo, media_group_id: "album" };
        const nextItem = { photo, media_group_id: "next album" };
        expect(await removedOf(group, user, [item, item, item])).toEqual([false, false, false]);
        expect(await removedOf(group, user, [text, nextItem, nextItem])).toEqual([
            true,
            true,
            true,
        ]);
    });

    test.each([
        ["separate messages, only one gets through", text, 2],
        ["items of an album, all get through", { photo, media_group_id: "album" }, 0],
    ])("when %s arrive together", async (_, content, removed) => {
        const group = await chatWith(SLOW);
        const from = createUser();
        const messages = await Promise.all(
            [1, 2, 3].map(() => sendMessage({ chat: group, from, ...content })),
        );
        expect(messages.filter(isDeleted)).toHaveLength(removed);
    });

    test("joining does not count as a message", async () => {
        const group = await chatWith(SLOW);
        const user = createUser();
        const join = { new_chat_members: [user] };
        expect(await removedOf(group, user, [join, text, join, text])).toEqual([
            false,
            false,
            false,
            true,
        ]);
    });
});

import { describe, expect, jest, setSystemTime, test } from "bun:test";
import {
    botOwner,
    createUser,
    sendMessage,
    settle,
    telegram,
    type IGroup,
} from "../../support/bot";
import { createChat, sentTo, writeRussian } from "../fixtures";
import { collectReports } from "../../support/logs";

// Answers to commands go through the same path. "!ban" without an id is the shortest way to get one.
const sendBan = (chat: IGroup, extra = {}) =>
    sendMessage({ chat, from: botOwner, text: "!ban", ...extra });

const deletedIds = () => telegram.payloads("deleteMessage").map((payload) => payload.message_id);

describe("the answer to a command that cannot be carried out", () => {
    test("replies to the command as Markdown without a link preview", async () => {
        const chat = await createChat();
        const command = await sendBan(chat);

        expect(sentTo(chat)).toHaveLength(1);
        expect(sentTo(chat)[0]).toMatchObject({
            reply_to_message_id: command.message_id,
            parse_mode: "Markdown",
            link_preview_options: { is_disabled: true },
        });
        expect(sentTo(chat)[0].text).toContain("!ban 123456");
    });

    for (const reply_remove of [true, false]) {
        test(`${reply_remove ? "disappears after reply_ttl seconds" : "stays when reply_remove is off"}`, async () => {
            jest.useFakeTimers();
            const chat = await createChat({ settings: { reply_remove, reply_ttl: 20 } });
            await sendBan(chat);
            const { message_id } = telegram.lastBotMessage(chat.id);

            jest.advanceTimersByTime(19_000);
            await settle();
            expect(deletedIds()).not.toContain(message_id);

            jest.advanceTimersByTime(1_000);
            await settle();
            expect(deletedIds().includes(message_id)).toBe(reply_remove);
        });
    }

    test("a rate limit pauses these answers and the warnings about Russian together", async () => {
        const chat = await createChat();
        telegram.fail("sendMessage", {
            code: 429,
            description: "Too Many Requests: retry after 30",
            retryAfter: 30,
        });
        await sendBan(chat);
        telegram.reset();

        await sendBan(chat);
        await writeRussian(chat);
        expect(sentTo(chat)).toEqual([]);

        setSystemTime(Date.now() + 121_000);
        await sendBan(chat);
        expect(sentTo(chat)).toHaveLength(1);
    });

    test("any other error is logged", async () => {
        const reports = collectReports();
        const chat = await createChat({ title: "Book club" });
        telegram.fail("sendMessage", {
            code: 400,
            description: "Bad Request: not enough rights to send text",
        });
        await sendBan(chat);

        expect(sentTo(botOwner)).toEqual([]);
        expect(reports()).toHaveLength(1);
        expect(reports()[0]).toContain("Book club");
        expect(reports()[0]).toContain("Bad Request: not enough rights to send text");
    });

    test("is not needed when the command replies to somebody, who is then banned", async () => {
        const chat = await createChat();
        const target = createUser();
        const reply_to_message = await sendMessage({ chat, from: target, text: "Добрий день" });

        await sendBan(chat, { reply_to_message });

        expect(telegram.payloads("banChatMember")).toEqual([
            { chat_id: chat.id, user_id: target.id },
        ]);
        expect(sentTo(chat)).toEqual([]);
    });
});

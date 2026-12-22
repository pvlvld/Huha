import { describe, expect, test } from "bun:test";
import {
    botOwner,
    createUser,
    privateChat,
    sendMessage,
    storedSettings,
    telegram,
} from "../../support/bot";
import { chatWith, isDeleted, post, RUSSIAN, sentTo } from "./helpers";

describe("removing a Russian message", () => {
    test("with ru_remove off the bot only replies", async () => {
        const { group, message } = await post(RUSSIAN, { ru_remove: false });
        expect(isDeleted(message)).toBe(false);
        expect(sentTo(group)).toHaveLength(1);
    });

    test("when the bot has no right to delete, removal is turned off for the chat", async () => {
        const group = await chatWith({ ru_threshold: 1, gif: false });
        telegram.fail("deleteMessage", {
            code: 400,
            description: "Bad Request: message can't be deleted",
        });

        await sendMessage({ chat: group, from: createUser(), text: RUSSIAN });
        const next = await sendMessage({ chat: group, from: createUser(), text: RUSSIAN });

        expect(await storedSettings(group)).toMatchObject({ ru_remove: false, gif: false });
        expect(isDeleted(next)).toBe(false);
        expect(sentTo(group)).toHaveLength(2);
    });

    test("any other error is reported to the bot owner and changes no settings", async () => {
        const group = await chatWith({ gif: false });
        telegram.fail("deleteMessage", {
            code: 400,
            description: "Bad Request: message to delete not found",
        });

        await sendMessage({ chat: group, from: createUser(), text: RUSSIAN });

        const reports = sentTo(botOwner).map((payload) => payload.text);
        expect(reports).toContainEqual(expect.stringContaining("message to delete not found"));
        expect(await storedSettings(group)).not.toHaveProperty("ru_remove");
    });
});

describe("the log of removed messages", () => {
    test("the bot owner gets the chat, the author, the text and the words", async () => {
        const user = createUser({ first_name: "Olena", last_name: "Koval", username: "olena_ok" });
        const group = await chatWith({}, { title: "Book_club", username: "book_chat" });

        await sendMessage({ chat: group, from: user, text: "Добре СЕГОДНЯ" });

        const [log, ...others] = sentTo(botOwner);
        expect(others).toEqual([]);
        expect(log.parse_mode).toBe("Markdown");
        // Underscores are escaped, otherwise Telegram takes them for italics.
        for (const part of [
            "Book\\_club",
            "@book\\_chat",
            String(group.id),
            "Olena Koval",
            "@olena\\_ok",
        ]) {
            expect(log.text).toContain(part);
        }
        expect(log.text).toContain(`tg://user?id=${user.id}`);
        expect(log.text).toContain("добре сегодня");
        expect(log.text).toContain("Reason: сегодня");
    });

    test("nothing is logged for a message that stays", async () => {
        await post("Добрий вечір");
        expect(sentTo(botOwner)).toEqual([]);
    });

    test("a log that cannot be sent does not stop the removal", async () => {
        telegram.fail(
            "sendMessage",
            { code: 400, description: "Bad Request: can't parse entities" },
            1,
            botOwner.id,
        );
        const { group, message } = await post(RUSSIAN);
        expect(isDeleted(message)).toBe(true);
        expect(sentTo(group)).toHaveLength(1);
    });

    test("removed messages are counted in the bot statistics", async () => {
        const deletedCount = async () => {
            await sendMessage({ chat: privateChat(botOwner), from: botOwner, text: "!updates" });
            return Number(/(\d+) deleted/.exec(sentTo(botOwner).at(-1)!.text)![1]);
        };
        const before = await deletedCount();
        await post(RUSSIAN);
        await post("Добрий вечір");
        expect(await deletedCount()).toBe(before + 1);
    });
});

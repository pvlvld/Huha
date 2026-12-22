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
import { collectLog, collectReports } from "../../support/logs";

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

    test("any other error is logged and changes no settings", async () => {
        const reports = collectReports();
        const group = await chatWith({ gif: false });
        telegram.fail("deleteMessage", {
            code: 400,
            description: "Bad Request: message to delete not found",
        });

        await sendMessage({ chat: group, from: createUser(), text: RUSSIAN });

        expect(reports()).toContainEqual(expect.stringContaining("message to delete not found"));
        expect(sentTo(botOwner)).toEqual([]);
        expect(await storedSettings(group)).not.toHaveProperty("ru_remove");
    });
});

describe("the log of removed messages", () => {
    test("has the chat, the author, the text and the words, and nothing goes to the bot owner", async () => {
        const logged = collectLog("log");
        const user = createUser({ first_name: "Olena", last_name: "Koval", username: "olena_ok" });
        const group = await chatWith({}, { title: "Book_club", username: "book_chat" });

        await sendMessage({ chat: group, from: user, text: "Добре СЕГОДНЯ" });

        const log = logged().find((line) => line.includes("Deleted Message"));
        for (const part of [
            "Book_club",
            "@book_chat",
            String(group.id),
            "Olena Koval",
            "@olena_ok",
            `tg://user?id=${user.id}`,
            "добре сегодня",
            "Reason: сегодня",
        ]) {
            expect(log).toContain(part);
        }
        expect(sentTo(botOwner)).toEqual([]);
    });

    test("links a basic group by its whole id", async () => {
        const logged = collectLog("log");
        const id = -123456;
        telegram.addChat({
            info: { id, type: "group", title: "Basic" },
            members: new Map(),
            memberCount: 2,
        });

        await sendMessage({
            chat: { id, type: "group", title: "Basic" } as never,
            from: createUser(),
            text: RUSSIAN,
        });

        expect(logged().join()).toContain(`[${id}](t.me/c/${id})`);
    });

    test("nothing is logged for a message that stays", async () => {
        const logged = collectLog("log");
        await post("Добрий вечір");
        expect(logged().filter((line) => line.includes("Deleted Message"))).toEqual([]);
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

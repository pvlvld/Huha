import { describe, expect, spyOn, test } from "bun:test";
import { botOwner, createUser, sendMessage, storedSettings, telegram } from "../../support/bot";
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

describe("what people write never reaches the log", () => {
    const allLogs = () => {
        const logs = [collectLog("log"), collectLog("error")];
        return () => logs.flatMap((read) => read()).join("\n");
    };
    const author = () => createUser({ first_name: "Olena", username: "olena_ok" });

    test("when a message is removed, and nothing goes to the bot owner", async () => {
        const logged = allLogs();
        const { message } = await post("Добре СЕГОДНЯ", {}, author());
        expect(isDeleted(message)).toBe(true);
        expect(logged()).toBe("");
        expect(sentTo(botOwner)).toEqual([]);
    });

    test("when the warning that quotes it cannot be sent", async () => {
        const logged = spyOn(console, "error").mockImplementation(() => {});
        telegram.fail("sendMessage", { code: 400, description: "Bad Request: no rights" }, 5);
        await post("Добре СЕГОДНЯ", {}, author());
        const printed = logged.mock.calls.map((args) => Bun.inspect(args)).join("\n");
        expect(printed).toContain("no rights");
        expect(printed.toLowerCase()).not.toContain("сегодня");
        expect(printed).not.toContain("Olena");
    });
});

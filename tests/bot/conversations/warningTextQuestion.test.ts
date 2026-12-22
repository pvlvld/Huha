import { describe, expect, test } from "bun:test";
import { createGroup, createUser, storedSettings, telegram } from "../../support/bot";
import { askedFor, reply, sentTexts } from "./conversationHelpers";

const PATH = ["Попередження", "Повідомлення"];
const ask = (texts: readonly string[]) => askedFor(PATH, "➕", { reply_msg: [...texts] });

describe("adding a text for warnings", () => {
    test("the question names the limits and the chat", async () => {
        const { group } = await ask(["Перша"]);

        const [text] = sentTexts();
        expect(text).toContain("Максимальна довжина: 150.");
        expect(text).toContain("Максимальна кількість: 5");
        expect(text).toEndWith(`id: ${group.id}`);
        expect(telegram.payloads("sendMessage")[0].reply_markup).toEqual({ force_reply: true });
    });

    test.each([
        { before: ["Перша"], after: ["Перша", "Нова"] },
        { before: ["1", "2", "3", "4"], after: ["1", "2", "3", "4", "Нова"] },
    ])("to $before.length existing ones saves it last and confirms it", async ({ before, after }) => {
        const { owner, group, question } = await ask(before);
        telegram.clearCalls();

        const answer = await reply(owner, question, { text: "Нова" });

        expect(await storedSettings(group)).toMatchObject({ reply_msg: after });
        expect(sentTexts()).toEqual(["Додано відповідь: Нова."]);
        expect(telegram.message(owner.id, question.message_id)).toBeUndefined();
        expect(telegram.message(owner.id, answer.message_id)).toBeUndefined();
    });

    test("a sixth text is refused", async () => {
        const before = ["1", "2", "3", "4", "5"];
        const { owner, group, question } = await ask(before);
        telegram.clearCalls();

        await reply(owner, question, { text: "Нова" });

        expect(await storedSettings(group)).toEqual({ reply_msg: before });
        expect(sentTexts()).toEqual(["Досягнуто максимальної кількості відповідей 5. Видаліть одну з наявних."]);
    });

    test("150 characters are accepted, 151 are refused", async () => {
        const accepted = await ask(["Перша"]);
        await reply(accepted.owner, accepted.question, { text: "я".repeat(150) });
        expect(await storedSettings(accepted.group)).toMatchObject({ reply_msg: ["Перша", "я".repeat(150)] });

        const refused = await ask(["Перша"]);
        telegram.clearCalls();
        await reply(refused.owner, refused.question, { text: "я".repeat(151) });
        expect(await storedSettings(refused.group)).toEqual({ reply_msg: ["Перша"] });
        expect(sentTexts()).toEqual(["Довжина відповіді 151. Максимальна довжина 150"]);
    });

    test("a message without text is ignored", async () => {
        const { owner, group, question } = await ask(["Перша"]);
        telegram.clearCalls();

        await reply(owner, question, { caption: "Нова" });

        expect(await storedSettings(group)).toEqual({ reply_msg: ["Перша"] });
        expect(sentTexts()).toEqual([]);
    });

    test("the name template is saved as it is, and the confirmation shows it filled in", async () => {
        const { owner, group, question } = await ask(["Перша"]);
        telegram.clearCalls();

        await reply(owner, question, { text: "%NAME%, українською!" });

        expect(await storedSettings(group)).toMatchObject({ reply_msg: ["Перша", "%NAME%, українською!"] });
        // BUG?: the name is an HTML link, but the confirmation is sent as Markdown, so the user sees raw tags.
        expect(telegram.payloads("sendMessage")).toEqual([
            expect.objectContaining({
                text: `Додано відповідь: <a href="tg://user?id=${owner.id}">Olena</a>, українською!.`,
                parse_mode: "Markdown",
            }),
        ]);
    });

    test("a reply to a message without a chat id changes and deletes nothing", async () => {
        const { owner, group, question } = await ask(["Перша"]);
        telegram.clearCalls();

        const other = { ...question, text: "🇺🇦 Налаштування чатів." } as typeof question;
        const answer = await reply(owner, other, { text: "Нова" });

        expect(await storedSettings(group)).toEqual({ reply_msg: ["Перша"] });
        expect(telegram.calls()).toEqual([]);
        expect(telegram.message(owner.id, answer.message_id)).toBeDefined();
    });

    test("an answer to a message about a foreign chat changes nothing there", async () => {
        const foreign = await createGroup({ title: "Foreign", owner: createUser(), settings: { reply_msg: ["Чужа"] } });
        const { owner, question } = await ask(["Перша"]);
        telegram.clearCalls();

        await reply(owner, { ...question, text: `id: ${foreign.id}` } as typeof question, { text: "Нова" });

        expect(await storedSettings(foreign)).toEqual({ reply_msg: ["Чужа"] });
        expect(sentTexts()).toEqual([]);
    });
});

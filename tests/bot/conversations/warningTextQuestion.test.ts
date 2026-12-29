import { describe, expect, test } from "bun:test";
import { bot, clickButton, createUser, shown, storedSettings, telegram } from "../../support/bot";
import { openMenu } from "../menus/menuHelpers";
import { ASK_AGAIN, askedFor, lastRefusal, reply, sentTexts } from "./conversationHelpers";
import { updateChatSettingsParam } from "../../../src/modules/chat-settings";

const PATH = ["Попередження", "Тексти"];
const ask = (texts: readonly string[]) => askedFor(PATH, "Додати текст", { reply_msg: [...texts] });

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
    ])(
        "to $before.length existing ones saves it last and confirms it",
        async ({ before, after }) => {
            const { owner, group, question } = await ask(before);
            telegram.clearCalls();

            const answer = await reply(owner, question, { text: "Нова" });

            expect(await storedSettings(group)).toMatchObject({ reply_msg: after });
            expect(sentTexts()).toEqual(["Додано відповідь: Нова."]);
            expect(shown(telegram.lastBotMessage(owner.id))).toContain("Нова");
            expect(telegram.message(owner.id, question.message_id)).toBeUndefined();
            expect(telegram.message(owner.id, answer.message_id)).toBeUndefined();
        },
    );

    test("a sixth text is refused", async () => {
        const before = ["1", "2", "3", "4", "5"];
        const { owner, group, question } = await ask(before.slice(0, 4));
        // Filled up after the question: at the maximum the menu has no button to ask it.
        await updateChatSettingsParam(bot.api, BigInt(group.id), { reply_msg: before });
        telegram.clearCalls();

        await reply(owner, question, { text: "Нова" });

        expect(await storedSettings(group)).toEqual({ reply_msg: before });
        expect(sentTexts()).toEqual([
            "Досягнуто максимальної кількості відповідей 5. Видаліть одну з наявних.",
        ]);
    });

    test("a text whose HTML Telegram rejects is not saved, and the admin is told why", async () => {
        const { owner, group, question } = await ask(["Перша"]);
        telegram.clearCalls();
        const description = `Bad Request: can't parse entities: Unsupported start tag "x" at byte offset 40`;
        telegram.fail("sendMessage", { code: 400, description });

        await reply(owner, question, { text: "<x>Нова" });

        expect(await storedSettings(group)).toEqual({ reply_msg: ["Перша"] });
        const [, explanation] = sentTexts();
        expect(explanation).toContain("Відповідь не збережено");
        expect(explanation).toContain(description);
    });

    test.each([
        "network",
        { code: 403, description: "Forbidden: bot was blocked by the user" },
    ] as const)(
        "a confirmation that fails for another reason (%p) does not blame the HTML",
        async (failure) => {
            const { owner, group, question } = await ask(["Перша"]);
            telegram.clearCalls();
            // Enough to outlast the retries of a lost connection.
            telegram.fail("sendMessage", failure, failure === "network" ? 2 : 1);

            await reply(owner, question, { text: "Нова" });

            expect(await storedSettings(group)).toMatchObject({ reply_msg: ["Перша", "Нова"] });
            expect(sentTexts().join()).not.toContain("не збережено");
        },
    );

    async function twoAdminsAnswerAtOnce(maxAmount: number) {
        const second = createUser();
        const { owner, group, question } = await askedFor(
            PATH,
            "Додати текст",
            { reply_max_amount: maxAmount },
            { admins: [second] },
        );
        await clickButton(await openMenu(second, "Book club", ...PATH), "Додати текст", second);
        const secondQuestion = telegram.lastBotMessage(second.id);
        telegram.clearCalls();

        await Promise.all([
            reply(owner, question, { text: "Перша нова" }),
            reply(second, secondQuestion, { text: "Друга нова" }),
        ]);
        return (await storedSettings(group))!.reply_msg as string[];
    }

    test("two texts added at the same moment are both kept", async () => {
        const saved = await twoAdminsAnswerAtOnce(5);

        expect(saved.slice(1).sort()).toEqual(["Друга нова", "Перша нова"]);
    });

    test("two texts added at the same moment do not pass the maximum count", async () => {
        const saved = await twoAdminsAnswerAtOnce(2);

        expect(saved).toHaveLength(2);
        expect(sentTexts()).toContain(
            "Досягнуто максимальної кількості відповідей 2. Видаліть одну з наявних.",
        );
    });

    test("150 characters are accepted, 151 are refused", async () => {
        const accepted = await ask(["Перша"]);
        await reply(accepted.owner, accepted.question, { text: "я".repeat(150) });
        expect(await storedSettings(accepted.group)).toMatchObject({
            reply_msg: ["Перша", "я".repeat(150)],
        });

        const refused = await ask(["Перша"]);
        telegram.clearCalls();
        await reply(refused.owner, refused.question, { text: "я".repeat(151) });
        expect(await storedSettings(refused.group)).toEqual({ reply_msg: ["Перша"] });
        expect(sentTexts()).toEqual(["Довжина відповіді 151. Максимальна довжина 150"]);
    });

    test("a message without text is refused", async () => {
        const { owner, group, question } = await ask(["Перша"]);
        telegram.clearCalls();

        await reply(owner, question, { caption: "Нова" });

        expect(await storedSettings(group)).toEqual({ reply_msg: ["Перша"] });
        expect(sentTexts()).toEqual(["Потрібен текст. Нічого не збережено."]);
    });

    test("a text that starts with a slash is a text, a bare command is a command", async () => {
        const text = "/rules: спілкуйтесь українською!";
        const { owner, group, question } = await ask(["Перша"]);
        await reply(owner, question, { text });
        expect(await storedSettings(group)).toMatchObject({ reply_msg: ["Перша", text] });

        const next = await ask(["Перша"]);
        await reply(next.owner, next.question, { text: "/start home_1" });
        await reply(next.owner, next.question, { text: "Нова" });
        expect(await storedSettings(next.group)).toEqual({ reply_msg: ["Перша"] });
    });

    test("a refused text stays in the chat, so that it can be corrected", async () => {
        const { owner, question } = await ask(["Перша"]);

        const answer = await reply(owner, question, { text: "я".repeat(151) });

        expect(telegram.message(owner.id, answer.message_id)).toBeDefined();
        await clickButton(lastRefusal(owner).message, ASK_AGAIN, owner);
        expect(sentTexts().at(-1)).toStartWith("Надішліть нову відповідь");
    });

    test("the name template is saved as it is, and the confirmation shows it filled in", async () => {
        const { owner, group, question } = await ask(["Перша"]);
        telegram.clearCalls();

        await reply(owner, question, { text: "%NAME%, українською!" });

        expect(await storedSettings(group)).toMatchObject({
            reply_msg: ["Перша", "%NAME%, українською!"],
        });
        expect(telegram.payloads("sendMessage")).toEqual([
            expect.objectContaining({
                text: `Додано відповідь: <a href="tg://user?id=${owner.id}">Olena</a>, українською!.`,
                parse_mode: "HTML",
            }),
        ]);
    });

    test("a reply to another message changes and deletes nothing", async () => {
        const { owner, group, question } = await ask(["Перша"]);
        telegram.clearCalls();

        const other = { ...question, message_id: 1, text: "Ваші чати" } as typeof question;
        const answer = await reply(owner, other, { text: "Нова" });

        expect(await storedSettings(group)).toEqual({ reply_msg: ["Перша"] });
        expect(telegram.calls()).toEqual([]);
        expect(telegram.message(owner.id, answer.message_id)).toBeDefined();
    });
});

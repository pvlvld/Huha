import { describe, expect, spyOn, test } from "bun:test";
import type { ChatSettings } from "../../../src/modules/chat-settings/chat-settings.types";
import {
    bot,
    clickButton,
    createGroup,
    createUser,
    editMessage,
    findButton,
    privateChat,
    sendMessage,
    shown,
    storedSettings,
    telegram,
} from "../../support/bot";
import prisma from "../../../src/infra/prisma";
import { getChatSettings } from "../../../src/modules/chat-settings";
import { redisStore } from "../../support/fakeRedis";
import { demote, isOn, openMenu } from "../menus/menuHelpers";
import { ASK_AGAIN, askedFor, lastRefusal, reply, sentTexts } from "./conversationHelpers";

const PUNISHMENT_TIMES: [string, number][] = [
    ["30", 30],
    ["3600", 3600],
    ["31622400", 31_622_400],
    // Telegram treats these as "forever", which is stored as 0.
    ["29", 0],
    ["31622401", 0],
    ["-60", 0],
    ["0", 0],
];

interface IQuestionCase {
    path: string[];
    /** Shows the current value and asks for another. */
    button: string;
    setting: keyof ChatSettings;
    before: Partial<ChatSettings>;
    byDefault: number;
    /** Text the user sends, and the value the bot saves. */
    answers: [string, number][];
    confirmation: string;
}

const QUESTIONS: IQuestionCase[] = [
    {
        path: ["Російська"],
        button: "40%",
        setting: "ru_threshold",
        before: { ru_threshold_type: "percent", ru_threshold: 40 },
        byDefault: 1,
        answers: [
            ["1", 1],
            ["0", 1],
            ["100", 100],
            ["101", 100],
            ["-5", 1],
            ["25%", 25],
            ["7.9", 7],
        ],
        confirmation: "55%",
    },
    {
        path: ["Попередження"],
        button: "40 с",
        setting: "reply_ttl",
        before: { reply_ttl: 40 },
        byDefault: 30,
        answers: [
            ["5", 5],
            ["0", 5],
            ["4", 5],
            ["1800", 1800],
            ["1801", 1800],
            ["-5", 5],
        ],
        confirmation: "55 с",
    },
    {
        path: ["Російська"],
        button: "40 с",
        setting: "ru_restrict_time",
        before: { ru_restrict_type: "mute", ru_restrict_time: 40 },
        byDefault: 0,
        answers: PUNISHMENT_TIMES,
        confirmation: "55 с",
    },
    {
        path: ["Спам і медіа"],
        button: "40 с",
        setting: "media_restrict_time",
        before: { media_restrict_time: 40 },
        byDefault: 60,
        answers: PUNISHMENT_TIMES,
        confirmation: "55 с",
    },
    {
        path: ["Повільний режим"],
        button: "40 хв",
        setting: "slow_mode_minutes",
        before: { slow_mode: true, slow_mode_minutes: 40 },
        byDefault: 0,
        answers: [
            ["1", 1],
            ["10080", 10_080],
            ["10081", 10_080],
            ["-5", 0],
            ["0", 0],
        ],
        confirmation: "55 хв",
    },
];

describe.each(QUESTIONS)("question about $setting", (example) => {
    const { path, button, setting, before, byDefault, answers, confirmation } = example;
    const ask = () => askedFor(path, button, before);

    test("names the chat and asks for a reply", async () => {
        const { group } = await ask();

        const [sent] = telegram.payloads("sendMessage");
        expect(sent.reply_markup).toEqual({ force_reply: true });
        expect(sent.text).toEndWith(`id: ${group.id}`);
    });

    test.each(answers)("the answer %p is saved as %p", async (text, saved) => {
        const { owner, group, question } = await ask();

        await reply(owner, question, { text });

        expect({ [setting]: byDefault, ...(await storedSettings(group)) }).toMatchObject({
            [setting]: saved,
        });
    });

    test("an accepted answer is confirmed, and the question and the answer are deleted", async () => {
        const { owner, question } = await ask();
        telegram.clearCalls();

        const answer = await reply(owner, question, { text: "55" });

        const menu = telegram.lastBotMessage(owner.id);
        expect(shown(menu)).toStartWith(`✓ Збережено: ${confirmation}.`);
        expect(findButton(menu, confirmation)?.text).toBe(`✓ ${confirmation}`);
        expect(telegram.message(owner.id, question.message_id)).toBeUndefined();
        expect(telegram.message(owner.id, answer.message_id)).toBeUndefined();
    });

    test("the value is saved even when the confirmation cannot be sent and nothing can be deleted", async () => {
        const log = spyOn(console, "error").mockImplementation(() => {});
        const { owner, group, question } = await ask();
        telegram.fail("sendRichMessage", {
            code: 403,
            description: "Forbidden: bot was blocked by the user",
        });
        telegram.fail(
            "deleteMessage",
            { code: 400, description: "Bad Request: message can't be deleted" },
            2,
        );

        await reply(owner, question, { text: "55" });
        log.mockRestore();

        expect(await storedSettings(group)).toMatchObject({ [setting]: 55 });
    });

    test.each([
        { name: "words", content: { text: "багато" } },
        { name: "a message without text", content: { caption: "55" } },
    ])(
        "$name instead of a number: the admin is told, keeps the message and can try again",
        async ({ content }) => {
            const { owner, group, question } = await ask();
            telegram.clearCalls();

            const answer = await reply(owner, question, content);

            expect(await storedSettings(group)).toEqual(before);
            expect(telegram.message(owner.id, answer.message_id)).toBeDefined();
            const { text, message } = lastRefusal(owner);
            expect(text).toStartWith("Потрібне ціле число");
            expect(telegram.message(owner.id, question.message_id)).toBeUndefined();

            await clickButton(message, ASK_AGAIN, owner);
            await reply(owner, telegram.lastBotMessage(owner.id), { text: "55" });
            expect(await storedSettings(group)).toMatchObject({ [setting]: 55 });
        },
    );

    test("a reply to another message changes and deletes nothing", async () => {
        const { owner, group, question } = await ask();
        telegram.clearCalls();

        const other = { ...question, message_id: 1, text: "Ваші чати" } as typeof question;
        const answer = await reply(owner, other, { text: "55" });

        expect(await storedSettings(group)).toEqual(before);
        expect(telegram.calls()).toEqual([]);
        expect(telegram.message(owner.id, answer.message_id)).toBeDefined();
    });

    test("an admin who was demoted before answering changes nothing", async () => {
        const admin = createUser();
        const group = await createGroup({
            title: "Book club",
            owner: createUser(),
            admins: [admin],
            settings: before,
        });
        await sendMessage({ chat: group, from: admin, text: "Добрий день" }); // the bot now knows the admins
        const menu = await openMenu(admin, "Book club", ...path);
        await clickButton(menu, button, admin);
        const question = telegram.lastBotMessage(admin.id);
        await demote(group, admin);
        telegram.clearCalls();

        await reply(admin, question, { text: "55" });

        expect(await storedSettings(group)).toEqual(before);
        expect(sentTexts()).toEqual(["Схоже, що ти вже не адмін в цій групі :("]);
    });

    test("the chat is the one the question was asked about, whatever the message says", async () => {
        const foreign = await createGroup({
            title: "Foreign",
            owner: createUser(),
            settings: before,
        });
        const { owner, group, question } = await ask();

        await reply(owner, { ...question, text: `id: ${foreign.id}` } as typeof question, {
            text: "55",
        });

        expect(await storedSettings(foreign)).toEqual(before);
        expect(await storedSettings(group)).toMatchObject({ [setting]: 55 });
    });
});

describe("leaving a question unanswered", () => {
    const ask = () => askedFor(["Попередження"], "40 с", { reply_ttl: 40 });

    test("a message that is not a reply ends it, so a later reply is ignored", async () => {
        const { owner, group, question } = await ask();
        telegram.clearCalls();

        await sendMessage({ chat: privateChat(owner), from: owner, text: "55" });
        expect(telegram.message(owner.id, question.message_id)).toBeDefined();
        await reply(owner, question, { text: "55" });

        expect(await storedSettings(group)).toEqual({ reply_ttl: 40 });
        expect(telegram.calls()).toEqual([]);
    });

    test("a command ends it and is carried out", async () => {
        const { owner, group, question } = await ask();
        telegram.clearCalls();

        await sendMessage({ chat: privateChat(owner), from: owner, text: "/settings" });
        expect(shown(telegram.lastBotMessage(owner.id))).toStartWith("Ваші чати");

        await reply(owner, question, { text: "55" });
        expect(await storedSettings(group)).toEqual({ reply_ttl: 40 });
    });

    // Telegram clients keep the forced reply open, so a command often arrives as the reply.
    test("a command sent as the reply is carried out too", async () => {
        const { owner, group, question } = await ask();
        telegram.clearCalls();

        await reply(owner, question, { text: "/settings" });

        expect(shown(telegram.lastBotMessage(owner.id))).toStartWith("Ваші чати");
        expect(await storedSettings(group)).toEqual({ reply_ttl: 40 });
    });

    test("a menu button ends it and works on the first press", async () => {
        const { owner, menu } = await ask();
        telegram.clearCalls();

        await clickButton(menu, "‹ Головна", owner);

        expect(shown(menu)).toStartWith("Book club");
    });

    test("editing an earlier message does not end it", async () => {
        const { owner, group, menu } = await ask();
        const earlier = await sendMessage({
            chat: privateChat(owner),
            from: owner,
            text: "привіт",
        });
        await clickButton(menu, "40 с", owner);
        const question = telegram.lastBotMessage(owner.id);

        await editMessage(earlier, { text: "вітаю" });
        await reply(owner, question, { text: "55" });

        expect(await storedSettings(group)).toMatchObject({ reply_ttl: 55 });
    });

    test("an answer to an older question does not go to the setting asked about last", async () => {
        const { owner, group, menu, question } = await ask();
        await clickButton(menu, "Тексти", owner);
        await clickButton(menu, "Додати текст", owner);
        telegram.clearCalls();

        const answer = await reply(owner, question, { text: "60" });

        expect(await storedSettings(group)).toEqual({ reply_ttl: 40 });
        const { text, message } = lastRefusal(owner);
        expect(text).toStartWith("Це відповідь на старе питання");
        expect(telegram.message(owner.id, answer.message_id)).toBeDefined();
        await clickButton(message, ASK_AGAIN, owner);
        expect(sentTexts().at(-1)).toStartWith("Надішліть нову відповідь");
    });

    test("a value the database did not take is not called saved", async () => {
        const log = spyOn(console, "error").mockImplementation(() => {});
        const { owner, group, question } = await ask();
        const write = spyOn(prisma.group, "update").mockRejectedValue(new Error("down"));

        const answer = await reply(owner, question, { text: "55" });
        write.mockRestore();
        log.mockRestore();

        expect(lastRefusal(owner).text).toStartWith("Не вдалося зберегти");
        expect(telegram.message(owner.id, answer.message_id)).toBeDefined();
        expect(await storedSettings(group)).toEqual({ reply_ttl: 40 });
        expect(await getChatSettings(bot.api, BigInt(group.id))).toMatchObject({ reply_ttl: 40 });
    });
});

test.each(["0", "-5"])(
    "a slow mode delay of %p is answered with slow mode being off",
    async (text) => {
        const { owner, group, question } = await askedFor(["Повільний режим"], "40 хв", {
            slow_mode: true,
            slow_mode_minutes: 40,
        });
        telegram.clearCalls();

        await reply(owner, question, { text });

        const menu = telegram.lastBotMessage(owner.id);
        expect(shown(menu)).toStartWith("✓ Збережено: повільний режим вимкнено.");
        expect(isOn(menu, "Вимк.")).toBe(true);
        expect(await storedSettings(group)).not.toHaveProperty("slow_mode");
    },
);

test("a new slow mode delay frees the waiting members of that chat only", async () => {
    const { owner, group, question } = await askedFor(["Повільний режим"], "40 хв", {
        slow_mode: true,
        slow_mode_minutes: 40,
    });
    redisStore.set(`chat:${group.id}:user_slow_mode:1`, "1", 300);
    redisStore.set("chat:-1009999:user_slow_mode:1", "1", 300);

    await reply(owner, question, { text: "10" });

    expect(redisStore.keys()).toEqual(["chat:-1009999:user_slow_mode:1"]);
});

test("a delay typed while slow mode is off switches it on", async () => {
    const { owner, group, question } = await askedFor(["Повільний режим"], "Інше", { gif: false });

    await reply(owner, question, { text: "10" });

    expect(await storedSettings(group)).toMatchObject({ slow_mode: true, slow_mode_minutes: 10 });
});

test("a percent typed while words are counted switches to percent", async () => {
    const { owner, group, question } = await askedFor(["Російська"], "Інший відсоток", {
        ru_threshold: 3,
    });

    await reply(owner, question, { text: "20" });

    expect(await storedSettings(group)).toMatchObject({
        ru_threshold_type: "percent",
        ru_threshold: 20,
    });
});

test("a time typed while warnings stay switches their removal on", async () => {
    const { owner, group, question } = await askedFor(["Попередження"], "Інше", {
        reply_remove: false,
    });

    await reply(owner, question, { text: "55" });

    expect(await storedSettings(group)).not.toHaveProperty("reply_remove");
});

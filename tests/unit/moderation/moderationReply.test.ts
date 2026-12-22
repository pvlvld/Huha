import { describe, expect, jest, setSystemTime, test } from "bun:test";
import {
    botOwner,
    clickButton,
    createUser,
    settle,
    storedSettings,
    telegram,
    type IGroup,
} from "../../support/bot";
import { createChat, russianWarning, sentTo, writeRussian } from "../fixtures";
import { collectReports } from "../../support/logs";

const RATE_LIMIT = { code: 429, description: "Too Many Requests: retry after 30", retryAfter: 30 };

describe("the reply to a Russian message", () => {
    for (const moderation_buttons of [true, false]) {
        test(`answers the message without a link preview, moderation buttons: ${moderation_buttons}`, async () => {
            const chat = await createChat({ settings: { moderation_buttons } });
            const message = await writeRussian(chat);

            expect(sentTo(chat)).toHaveLength(1);
            expect(sentTo(chat)[0]).toMatchObject({
                reply_to_message_id: message.message_id,
                link_preview_options: { is_disabled: true },
                parse_mode: "HTML",
            });
            expect(sentTo(chat)[0].text).toContain("это, хорошо");
            expect("reply_markup" in sentTo(chat)[0]).toBe(moderation_buttons);
        });

        test(`disappears after reply_ttl seconds, moderation buttons: ${moderation_buttons}`, async () => {
            jest.useFakeTimers();
            const chat = await createChat({
                settings: { moderation_buttons, ru_remove: false, reply_ttl: 45 },
            });
            await writeRussian(chat);
            const reply = telegram.lastBotMessage(chat.id);

            jest.advanceTimersByTime(44_000);
            await settle();
            expect(telegram.calls("deleteMessage")).toEqual([]);

            jest.advanceTimersByTime(1_000);
            await settle();
            expect(telegram.payloads("deleteMessage")).toEqual([
                { chat_id: chat.id, message_id: reply.message_id },
            ]);
        });
    }

    test("stays when reply_remove is off", async () => {
        jest.useFakeTimers();
        const chat = await createChat({ settings: { reply_remove: false, ru_remove: false } });
        await writeRussian(chat);

        jest.advanceTimersByTime(3_600_000);
        await settle();

        expect(telegram.calls("deleteMessage")).toEqual([]);
    });

    test("the bot survives when its reply was already deleted by someone else", async () => {
        jest.useFakeTimers();
        const chat = await createChat({ settings: { ru_remove: false } });
        await writeRussian(chat);
        telegram.fail("deleteMessage", {
            code: 400,
            description: "Bad Request: message to delete not found",
        });

        jest.advanceTimersByTime(30_000);
        await settle();

        expect(telegram.calls("deleteMessage")).toHaveLength(1);
        await writeRussian(chat);
        expect(sentTo(chat)).toHaveLength(2);
    });
});

describe("when Telegram refuses the reply", () => {
    /** The report about the deleted message uses sendMessage too, so both calls have to fail. */
    const failReply = (error: Parameters<typeof telegram.fail>[1]) =>
        telegram.fail("sendMessage", error, 2);

    test("a rate limited chat gets no replies for two minutes, but messages are still deleted", async () => {
        const chat = await createChat({ settings: { moderation_buttons: false } });
        failReply(RATE_LIMIT);
        await writeRussian(chat);
        telegram.reset();

        setSystemTime(Date.now() + 110_000);
        const second = await writeRussian(chat);
        expect(sentTo(chat)).toEqual([]);
        expect(telegram.payloads("deleteMessage")).toEqual([
            { chat_id: chat.id, message_id: second.message_id },
        ]);

        setSystemTime(Date.now() + 11_000);
        await writeRussian(chat);
        expect(sentTo(chat)).toHaveLength(1);
    });

    test("a rate limit in one chat does not silence another", async () => {
        const limited = await createChat({ settings: { moderation_buttons: false } });
        const other = await createChat({ settings: { moderation_buttons: false } });
        failReply(RATE_LIMIT);
        await writeRussian(limited);

        await writeRussian(other);

        expect(sentTo(other)).toHaveLength(1);
    });

    test("with moderation buttons a rate limit pauses the replies too", async () => {
        const chat = await createChat();
        failReply(RATE_LIMIT);
        await writeRussian(chat);
        telegram.reset();

        await writeRussian(chat);

        expect(sentTo(chat)).toHaveLength(0);
    });

    test("other errors are logged and do not pause the replies", async () => {
        const reports = collectReports();
        const chat = await createChat({
            title: "Book club",
            settings: { moderation_buttons: false },
        });
        failReply({ code: 400, description: "Bad Request: message to be replied not found" });
        await writeRussian(chat);

        expect(sentTo(botOwner)).toEqual([]);
        const report = reports().at(-1)!;
        expect(report).toContain("Book club");
        expect(report).toContain("Bad Request: message to be replied not found");

        const before = sentTo(chat).length;
        await writeRussian(chat);
        expect(sentTo(chat)).toHaveLength(before + 1);
    });
});

describe("deleting a Russian message", () => {
    test("the setting turns itself off when the bot may not delete messages in the chat", async () => {
        const chat = await createChat();
        telegram.fail("deleteMessage", {
            code: 400,
            description: "Bad Request: message can't be deleted",
        });

        await writeRussian(chat);
        expect(await storedSettings(chat)).toMatchObject({ ru_remove: false });

        telegram.clearCalls();
        await writeRussian(chat);
        expect(telegram.calls("deleteMessage")).toEqual([]);
        expect(sentTo(chat)).toHaveLength(1);
    });

    test("any other error keeps the setting and is logged", async () => {
        const reports = collectReports();
        const chat = await createChat();
        telegram.fail("deleteMessage", {
            code: 400,
            description: "Bad Request: message to delete not found",
        });

        await writeRussian(chat);

        expect(await storedSettings(chat)).not.toHaveProperty("ru_remove");
        expect(reports()).toContainEqual(
            expect.stringContaining("Bad Request: message to delete not found"),
        );
        expect(sentTo(botOwner)).toEqual([]);
    });
});

describe("placeholders in the reply text", () => {
    test("%NAME% becomes a link to the author, every time it is used", async () => {
        const author = createUser({ first_name: "Taras", last_name: "Koval" });
        const link = `<a href="tg://user?id=${author.id}">Taras Koval</a>`;

        const text = await russianWarning(
            { reply_msg: ["%NAME%, hi %NAME%"], moderation_buttons: false },
            author,
        );

        expect(text).toStartWith(`${link}, hi ${link}`);
    });

    test("HTML in the author's name is escaped", async () => {
        const author = createUser({ first_name: "<i>Taras" });

        const text = await russianWarning(
            { reply_msg: ["%NAME%"], moderation_buttons: false },
            author,
        );

        expect(text).toStartWith(`<a href="tg://user?id=${author.id}">&lt;i&gt;Taras</a>`);
    });

    test("a name with $& in it is inserted as it is", async () => {
        const author = createUser({ first_name: "Cash $&" });

        const text = await russianWarning(
            { reply_msg: ["%NAME%"], moderation_buttons: false },
            author,
        );

        expect(text).toStartWith(`<a href="tg://user?id=${author.id}">Cash $&amp;</a>`);
    });
});

describe("the hidden link that remembers whose message was deleted", () => {
    /** The fake Telegram does not parse HTML, so the link of the reply is turned into an entity here. */
    function parseHiddenLink(chat: IGroup) {
        const { text } = telegram.lastBotMessage(chat.id) as { text: string };
        return withLastLink(chat, /<a href="([^"]+)">\.<\/a>$/.exec(text)![1]);
    }

    function withLastLink(chat: IGroup, url: string) {
        const reply = telegram.lastBotMessage(chat.id);
        const parsed = { ...reply, entities: [{ type: "text_link", offset: 0, length: 1, url }] };
        telegram.storeMessage(parsed as typeof reply);
        return parsed as typeof reply;
    }

    test("the ban button bans the author of the deleted message", async () => {
        const admin = createUser();
        const author = createUser();
        const chat = await createChat({ admins: [admin] });
        await writeRussian(chat, author);

        await clickButton(parseHiddenLink(chat), "Бан", admin);

        expect(telegram.payloads("banChatMember")).toEqual([
            { chat_id: chat.id, user_id: author.id },
        ]);
    });

    test("the ban button bans the channel when the message was sent on its behalf", async () => {
        const admin = createUser();
        const chat = await createChat({ admins: [admin] });
        const channel = { id: -1_003_000_000_001, type: "channel", title: "Some channel" } as const;
        await writeRussian(chat, createUser(), { sender_chat: channel });

        await clickButton(parseHiddenLink(chat), "Бан", admin);

        expect(telegram.payloads("banChatSenderChat")).toEqual([
            { chat_id: chat.id, sender_chat_id: channel.id },
        ]);
        expect(telegram.calls("banChatMember")).toEqual([]);
    });

    test("the delete button removes the message the reply was about", async () => {
        const admin = createUser();
        const chat = await createChat({ admins: [admin], settings: { ru_remove: false } });
        const message = await writeRussian(chat);

        await clickButton(parseHiddenLink(chat), "Видалити", admin);

        expect(telegram.payloads("deleteMessage")).toEqual([
            { chat_id: chat.id, message_id: message.message_id },
        ]);
    });

    test("a reply whose last link is a different one cannot be used to ban", async () => {
        const admin = createUser();
        const chat = await createChat({ admins: [admin] });
        await writeRussian(chat);

        await clickButton(withLastLink(chat, "https://example.com/"), "Бан", admin);

        expect(telegram.calls("banChatMember")).toEqual([]);
        expect(telegram.payloads("answerCallbackQuery")[0]).toMatchObject({ show_alert: true });
    });
});

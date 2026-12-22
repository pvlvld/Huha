import { afterEach, describe, expect, jest, spyOn, test } from "bun:test";
import { botOwner, buttons, createUser, sendMessage, settle, telegram } from "../../support/bot";
import { stubHttp } from "../../support/network";
import { chatWith, isDeleted, post, RUSSIAN, sentTo } from "./helpers";
import { collectReports } from "../../support/logs";

const AD = '\n\n<a href="https://t.me/DecolonizationUkraine/23911">деколонізація</a>';
const GOOGLE = "https://translate.google.com/translate_a/";
const PEREVOD = "https://perevod.i.ua/";
const googleLink = (text: string) =>
    `<a href="https://translate.google.com/?sl=ru&tl=uk&text=${encodeURIComponent(text)}">${text}</a>`;

/** The reply to `text` with one template, without the footer every reply has. */
async function replyBody(text: string, template: string): Promise<string> {
    const { group } = await post(text, { reply_msg: [template], moderation_buttons: false });
    const [reply] = sentTo(group);
    expect(reply.text).toEndWith(AD);
    return reply.text.slice(0, -AD.length);
}

describe("the reply to a removed message", () => {
    test("names the author and the reason, and carries the moderation data", async () => {
        const user = createUser({ first_name: "Olena", last_name: "Koval" });
        const { group, message } = await post("добре сегодня", {}, user);

        expect(sentTo(group)).toHaveLength(1);
        expect(sentTo(group)[0]).toMatchObject({
            parse_mode: "HTML",
            reply_to_message_id: message.message_id,
            link_preview_options: { is_disabled: true },
            text:
                `<a href="tg://user?id=${user.id}">Olena Koval</a>, тут спілкуються ` +
                `<a href="https://t.me/setlanguage/uk">Українською</a>.\n\nПричина: «сегодня»${AD}` +
                `<a href="https://t.me/meta?uid=${user.id}?mid=${message.message_id}">.</a>`,
        });
    });

    test("for a channel, the moderation data holds the id of the channel", async () => {
        const channel = { id: -1_002_555_000_003, type: "channel" as const, title: "News" };
        const { group, message } = await post({ text: RUSSIAN, sender_chat: channel });

        expect(sentTo(group)[0].text).toContain(`uid=${channel.id}?mid=${message.message_id}`);
        expect(sentTo(group)[0].text).toContain(">News</a>");
    });

    test("offers moderators the actions the bot has not done itself", async () => {
        const labels = async (settings: Parameters<typeof post>[1]) => {
            const { group } = await post(RUSSIAN, settings);
            return buttons(telegram.lastBotMessage(group.id)).flat();
        };
        expect(await labels({ gif: false })).toEqual(["Бан"]);
        expect(await labels({ ru_remove: false })).toEqual(["Видалити", "Бан"]);
        expect(await labels({ ru_restrict_type: "ban" })).toEqual([]);
        expect(await labels({ moderation_buttons: false })).toEqual([]);
    });

    test("is not sent when replies are off, but the message is still removed", async () => {
        const { group, message } = await post(RUSSIAN, { reply_send: false });
        expect(sentTo(group)).toEqual([]);
        expect(isDeleted(message)).toBe(true);
    });

    test("goes to the forum topic of the message", async () => {
        const { group } = await post({
            text: RUSSIAN,
            message_thread_id: 77,
            is_topic_message: true,
        });
        expect(sentTo(group)[0]).toMatchObject({ message_thread_id: 77 });
    });

    test("contains the author's name with HTML characters escaped", async () => {
        const { group } = await post(RUSSIAN, {}, createUser({ first_name: "I <3 cats" }));
        expect(sentTo(group)[0].text).toContain(">I &lt;3 cats</a>");
    });
});

describe("reply templates", () => {
    afterEach(() => void jest.restoreAllMocks());

    test("one of the chat's templates is picked at random, including the first and the last", async () => {
        const settings = { reply_msg: ["first", "second", "third"], moderation_buttons: false };
        for (const [random, expected] of [
            [0, "first"],
            [0.5, "second"],
            [0.999, "third"],
        ] as const) {
            spyOn(Math, "random").mockReturnValue(random);
            const { group } = await post(RUSSIAN, settings);
            expect(sentTo(group)[0].text).toBe(expected + AD);
        }
    });

    test("every occurrence of a placeholder is replaced", async () => {
        expect(await replyBody("сегодня спасибо", "%REASON%! %REASON%!")).toBe(
            "сегодня, спасибо! сегодня, спасибо!",
        );
    });

    test("at most five words are listed", async () => {
        expect(await replyBody("ыа ыб ыв ыг ыд ые", "%REASON%")).toBe("ыа, ыб, ыв, ыг, ыд");
    });

    test("a reason of 50 characters or more is cut to 49 and an ellipsis", async () => {
        expect(await replyBody("ы".repeat(49), "%REASON%")).toBe("ы".repeat(49));
        expect(await replyBody("ы".repeat(50), "%REASON%")).toBe("ы".repeat(49) + "...");
    });

    test("%REASON_GT% is a Google Translate link with an encoded query", async () => {
        const body = await replyBody("сегодня спасибо", "Переклад: %REASON_GT%");
        expect(body).toBe(`Переклад: ${googleLink("сегодня, спасибо")}`);
        expect(body).toContain("text=%D1%81%D0%B5%D0%B3");
    });
});

describe("%REASON_UK%, the translated reason", () => {
    test("comes from Google Translate", async () => {
        let query: URLSearchParams | undefined;
        stubHttp(GOOGLE, (_, init) => {
            query = new URLSearchParams(String(init?.body));
            return Response.json({ sentences: [{ trans: "сьогодні, " }, { trans: "дякую" }] });
        });

        expect(await replyBody("сегодня спасибо", "Українською: %REASON_UK%")).toBe(
            "Українською: сьогодні, дякую",
        );
        expect(Object.fromEntries(query!)).toMatchObject({
            sl: "ru",
            tl: "uk",
            q: "сегодня, спасибо",
        });
    });

    test("comes from perevod.i.ua when Google fails", async () => {
        stubHttp(GOOGLE, () => new Response("", { status: 500 }));
        stubHttp(
            PEREVOD,
            () => new Response('<textarea name="x[translated_text]">\nсьогодні</textarea>'),
        );

        expect(await replyBody(RUSSIAN, "%REASON_UK%")).toBe("сьогодні");
    });

    test.each([
        ["fails", () => new Response("", { status: 500 })],
        ["returns a page without a translation", () => new Response("<html></html>")],
        ["cannot be reached", () => Promise.reject(new Error("Test network failure"))],
    ])("is a Google Translate link when the second service %s too", async (_, respond) => {
        stubHttp(GOOGLE, () => new Response("", { status: 500 }));
        stubHttp(PEREVOD, respond);

        expect(await replyBody(RUSSIAN, "%REASON_UK%")).toBe(googleLink(RUSSIAN));
    });

    test("is a link without any request for a reason of one or two letters", async () => {
        expect(await replyBody("из", "%REASON_UK%")).toBe(googleLink("из")); // a request would fail the test
    });
});

describe("removing the reply later", () => {
    async function replyAfter(seconds: number, settings: Parameters<typeof post>[1]) {
        jest.useFakeTimers();
        const { group } = await post(RUSSIAN, settings);
        const reply = telegram.lastBotMessage(group.id);
        jest.advanceTimersByTime(seconds * 1000);
        await settle();
        return reply;
    }

    test.each([true, false])(
        "the reply disappears after reply_ttl seconds (buttons: %p)",
        async (buttonsOn) => {
            const settings = { reply_ttl: 40, moderation_buttons: buttonsOn };
            expect(isDeleted(await replyAfter(39, settings))).toBe(false);
            expect(isDeleted(await replyAfter(40, settings))).toBe(true);
        },
    );

    test("a reply that somebody has already removed is no problem", async () => {
        const gone = { code: 400, description: "Bad Request: message to delete not found" };
        jest.useFakeTimers();
        const { group } = await post(RUSSIAN, { reply_ttl: 40 });
        telegram.clearCalls();
        telegram.fail("deleteMessage", gone, 1, group.id);

        jest.advanceTimersByTime(40_000);
        await settle();

        // One attempt and no report to the bot owner. An unhandled rejection would fail the test.
        expect(telegram.calls().map((call) => call.method)).toEqual(["deleteMessage"]);
    });

    test("the reply stays when reply_remove is off", async () => {
        expect(isDeleted(await replyAfter(3600, { reply_remove: false }))).toBe(false);
    });
});

describe("when the reply cannot be sent", () => {
    const TOO_MANY = { code: 429, description: "Too Many Requests: retry after 5", retryAfter: 5 };

    test.each([true, false])(
        "the message is still removed (buttons: %p)",
        async (moderation_buttons) => {
            const group = await chatWith({ moderation_buttons, gif: false });
            telegram.fail(
                "sendMessage",
                { code: 400, description: "Bad Request: not enough rights" },
                1,
                group.id,
            );

            const message = await sendMessage({ chat: group, from: createUser(), text: RUSSIAN });

            expect(() => telegram.lastBotMessage(group.id)).toThrow(); // the reply did fail
            expect(isDeleted(message)).toBe(true);
        },
    );

    async function repliesAfterFlood(moderation_buttons: boolean) {
        jest.useFakeTimers();
        const group = await chatWith({ moderation_buttons, reply_remove: false });
        const user = createUser();
        const repliesTo = async () => {
            telegram.clearCalls();
            const message = await sendMessage({ chat: group, from: user, text: RUSSIAN });
            expect(isDeleted(message)).toBe(true);
            return sentTo(group).length;
        };
        telegram.fail("sendMessage", TOO_MANY, 1, group.id);
        await repliesTo();
        const rightAfter = await repliesTo();
        jest.advanceTimersByTime(121_000);
        return { rightAfter, twoMinutesLater: await repliesTo() };
    }

    test("after a flood error the bot stops replying in that chat for two minutes", async () => {
        expect(await repliesAfterFlood(false)).toEqual({ rightAfter: 0, twoMinutesLater: 1 });
    });

    test("the failure is reported with its chat only when the reply has no buttons", async () => {
        for (const moderation_buttons of [true, false]) {
            const group = await chatWith({ moderation_buttons, gif: false });
            telegram.clearCalls();
            const reports = collectReports();
            telegram.fail(
                "sendMessage",
                { code: 400, description: "Bad Request: not enough rights" },
                1,
                group.id,
            );
            await sendMessage({ chat: group, from: createUser(), text: RUSSIAN });
            const failures = reports().filter((line) => line.includes("not enough rights"));
            expect(failures).toHaveLength(moderation_buttons ? 0 : 1);
            expect(sentTo(botOwner)).toEqual([]);
        }
    });

    test("with moderation buttons a flood error pauses the replies too", async () => {
        expect(await repliesAfterFlood(true)).toEqual({ rightAfter: 0, twoMinutesLater: 1 });
    });
});

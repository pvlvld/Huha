import { describe, expect, jest, spyOn, test } from "bun:test";
import { createUser, sendMessage, telegram, type IGroup } from "../../support/bot";
import { stubHttp } from "../../support/network";
import { chatWith, isDeleted, RUSSIAN, sentTo, UKRAINIAN } from "./helpers";

const LISTED = {
    ok: true,
    result: { reasons: [1], offenses: 3, messages: null, time_added: "2030-01-01T00:00:00Z" },
};
const banned = () => telegram.payloads("banChatMember").map((payload) => payload.user_id);

/** Answers CAS requests and returns the list of user ids the bot asked about. */
function stubCas(respond: () => Response | Promise<Response>): number[] {
    const asked: number[] = [];
    stubHttp("https://api.cas.chat/check", (url) => {
        asked.push(Number(new URL(url).searchParams.get("user_id")));
        return respond();
    });
    return asked;
}

const say = (chat: IGroup, from = createUser(), text = UKRAINIAN) =>
    sendMessage({ chat, from, text });

describe("the CAS spammer database (cas_check)", () => {
    test("a listed member is banned, the message is removed and the chat is told", async () => {
        const asked = stubCas(() => Response.json(LISTED));
        const group = await chatWith({ cas_check: true, gif: false });
        const user = createUser({ first_name: "Spammer" });

        const message = await say(group, user);

        expect(asked).toEqual([user.id]);
        expect(banned()).toEqual([user.id]);
        expect(isDeleted(message)).toBe(true);
        expect(sentTo(group)).toHaveLength(1);
        expect(sentTo(group)[0]).toMatchObject({
            parse_mode: "HTML",
            link_preview_options: { is_disabled: true },
            reply_parameters: { message_id: message.message_id, allow_sending_without_reply: true },
            text:
                `Користувач <a href="tg://user?id=${user.id}">Spammer</a> був заблокований через систему ` +
                `<a href="https://t.me/combot/cas?startapp=${user.id}">CAS</a>.`,
        });
    });

    test.each([
        ["is not listed", () => Response.json({ ok: false, description: "Record not found." })],
        [
            "has a record without reasons",
            () => Response.json({ ok: true, result: { ...LISTED.result, reasons: [] } }),
        ],
        ["gets an unknown answer", () => Response.json({ error: "maintenance" })],
        ["gets an error page", () => new Response("<html>", { status: 502 })],
        ["cannot be checked", () => Promise.reject(new Error("Test network failure"))],
    ])("a member who %s is left alone", async (_, respond) => {
        const asked = stubCas(respond);
        const message = await say(await chatWith({ cas_check: true, gif: false }));
        expect(asked).toHaveLength(1);
        expect(isDeleted(message)).toBe(false);
        expect(banned()).toEqual([]);
    });

    test("a person is looked up once, and the answer is used in every chat", async () => {
        const asked = stubCas(() => Response.json(LISTED));
        const user = createUser();
        await say(await chatWith({ cas_check: true, gif: false }), user);
        await say(await chatWith({ cas_check: true, gif: false }), user);
        expect(asked).toEqual([user.id]);
        expect(banned()).toEqual([user.id, user.id]);
    });

    test("nobody is looked up when the check is off, for admins, and for removed messages", async () => {
        const asked = stubCas(() => Response.json(LISTED));
        const admin = createUser();
        await say(await chatWith({ cas_check: false }));
        const group = await chatWith({ cas_check: true, gif: false }, { admins: [admin] });
        await say(group, admin);
        await say(group, createUser(), RUSSIAN);
        expect(asked).toEqual([]);
        expect(banned()).toEqual([]);
    });

    test.each([
        ["cannot be checked", () => Promise.reject(new Error("Test network failure"))],
        ["gets an error page", () => new Response("<html>", { status: 502 })],
        ["gets an unknown answer", () => Response.json({ error: "maintenance" })],
    ])("a lookup that %s is repeated with the next message", async (_, failure) => {
        const group = await chatWith({ cas_check: true, gif: false });
        const spammer = createUser();
        stubCas(failure);
        await say(group, spammer);

        const asked = stubCas(() => Response.json(LISTED));
        const message = await say(group, spammer);

        expect(asked).toEqual([spammer.id]);
        expect(isDeleted(message)).toBe(true);
    });

    test("an answer that a person is not listed is remembered", async () => {
        const asked = stubCas(() => Response.json({ ok: false, description: "Record not found." }));
        const group = await chatWith({ cas_check: true, gif: false });
        const user = createUser();
        await say(group, user);
        await say(group, user);
        expect(asked).toEqual([user.id]);
    });

    test("a lookup is given up after 3 seconds", async () => {
        const timeout = spyOn(AbortSignal, "timeout").mockImplementation(() => {
            const expired = new AbortController();
            setTimeout(() => expired.abort(), 10);
            return expired.signal;
        });
        stubHttp("https://api.cas.chat/check", (_, init) => {
            const { promise, reject } = Promise.withResolvers<Response>();
            init?.signal?.addEventListener("abort", () => reject(new Error("aborted")));
            // Without a signal the request would hang forever.
            return init?.signal ? promise : Response.json(LISTED);
        });
        const group = await chatWith({ cas_check: true, gif: false });

        const message = await say(group);
        await Bun.sleep(30);

        expect(timeout).toHaveBeenCalledWith(3000);
        expect(isDeleted(message)).toBe(false);
        expect(banned()).toEqual([]);
        timeout.mockRestore();
    });

    test("a channel is not looked up", async () => {
        const asked = stubCas(() => Response.json(LISTED));
        const group = await chatWith({ cas_check: true, gif: false });

        await sendMessage({
            chat: group,
            from: createUser({ is_bot: true, first_name: "Channel" }),
            sender_chat: { id: -1_002_888_000_009, type: "channel", title: "Some channel" },
            text: UKRAINIAN,
        });

        expect(asked).toEqual([]);
    });

    test("messages that arrive together share one lookup", async () => {
        const answer = Promise.withResolvers<Response>();
        const asked = stubCas(() => answer.promise);
        const group = await chatWith({ cas_check: true, gif: false });
        const user = createUser();

        const both = Promise.all([say(group, user), say(group, user)]);
        await Bun.sleep(10);
        answer.resolve(Response.json(LISTED));
        const messages = await both;

        expect(asked).toEqual([user.id]);
        expect(messages.map(isDeleted)).toEqual([true, true]);
    });

    test("an answer is trusted for 24 hours", async () => {
        jest.useFakeTimers();
        const asked = stubCas(() => Response.json({ ok: false, description: "Record not found." }));
        const group = await chatWith({ cas_check: true, gif: false });
        const user = createUser();

        await say(group, user);
        jest.advanceTimersByTime(23 * 60 * 60 * 1000);
        await say(group, user);
        expect(asked).toHaveLength(1);

        jest.advanceTimersByTime(2 * 60 * 60 * 1000);
        await say(group, user);
        expect(asked).toHaveLength(2);
    });

    test("the chat is not told about a ban that failed", async () => {
        stubCas(() => Response.json(LISTED));
        telegram.fail("banChatMember", {
            code: 400,
            description: "Bad Request: not enough rights",
        });
        const group = await chatWith({ cas_check: true, gif: false });
        const message = await say(group);
        expect(isDeleted(message)).toBe(true);
        expect(sentTo(group)).toEqual([]);
    });

    test("the name in the notice is escaped", async () => {
        stubCas(() => Response.json(LISTED));
        const group = await chatWith({ cas_check: true, gif: false });
        await say(group, createUser({ first_name: "I <3 spam" }));
        expect(sentTo(group)[0].text).toContain(">I &lt;3 spam</a>");
    });
});

import { describe, expect, test } from "bun:test";
import translate from "../../../src/modules/moderation/translate.service";
import { createUser, sendMessage } from "../../support/bot";
import { stubHttp } from "../../support/network";
import { createChat, sentTo } from "../fixtures";

const GOOGLE = "https://translate.google.com/translate_a/";
const PEREVOD = "https://perevod.i.ua/";

const googleAnswers = (...parts: string[]) =>
    Response.json({ sentences: parts.map((trans) => ({ trans })) });
const perevodPage = (text: string) =>
    new Response(`<textarea name="translated_text]">\n${text}</textarea>`);
const linkFor = (word: string) =>
    `<a href="https://translate.google.com/?sl=ru&tl=uk&text=${encodeURIComponent(word)}">${word}</a>`;

/** What %REASON_UK% turns into when somebody writes `text`. */
async function translationInReply(text: string): Promise<string> {
    const chat = await createChat({
        settings: { reply_msg: ["[%REASON_UK%]"], moderation_buttons: false },
    });
    await sendMessage({ chat, from: createUser(), text });
    return /\[([^]*)\]/.exec(sentTo(chat)[0].text)![1];
}

describe("the translation of the found words, %REASON_UK%", () => {
    test("comes from Google, asked for Russian to Ukrainian", async () => {
        let request: URLSearchParams | undefined;
        stubHttp(GOOGLE, (_url, init) => {
            request = new URLSearchParams(String(init!.body));
            return googleAnswers("доб", "ре");
        });

        expect(await translationInReply("хорошо")).toBe("добре");
        expect(Object.fromEntries(request!)).toMatchObject({ sl: "ru", tl: "uk", q: "хорошо" });
    });

    test("comes from perevod.i.ua when Google refuses", async () => {
        let body: unknown;
        stubHttp(GOOGLE, () => new Response("", { status: 429 }));
        stubHttp(PEREVOD, (_url, init) => {
            body = JSON.parse(String(init!.body));
            return perevodPage("добре");
        });

        expect(await translationInReply("хорошо")).toBe("добре");
        expect(body).toEqual({ text: "хорошо" });
    });

    test("is a Google Translate link when both services fail", async () => {
        stubHttp(GOOGLE, () => new Response("", { status: 500 }));
        stubHttp(PEREVOD, () => new Response("<html>Service unavailable</html>"));

        expect(await translationInReply("хорошо")).toBe(linkFor("хорошо"));
    });

    // A one letter answer counts as "nothing found".
    test("a one letter answer of perevod.i.ua is dropped", async () => {
        stubHttp(GOOGLE, () => new Response("", { status: 500 }));
        stubHttp(PEREVOD, () => perevodPage("є"));

        expect(await translationInReply("хорошо")).toBe(linkFor("хорошо"));
    });

    test('is escaped: "&", "<" and "$&" reach the chat as text', async () => {
        stubHttp(GOOGLE, () => googleAnswers("a & <b> $& $`"));
        expect(await translationInReply("хорошо")).toBe("a &amp; &lt;b&gt; $&amp; $`");
    });

    test("is not looked for in the sender's name", async () => {
        stubHttp(GOOGLE, () => googleAnswers("добре"));
        const chat = await createChat({
            settings: { reply_msg: ["%NAME%: %REASON_UK%"], moderation_buttons: false },
        });
        const user = createUser({ first_name: "%REASON%%REASON_GT%%REASON_UK%" });

        await sendMessage({ chat, from: user, text: "хорошо" });

        expect(sentTo(chat)[0].text).toContain(`">${user.first_name}</a>: добре`);
    });

    test("perevod.i.ua gets valid JSON whatever the text holds", async () => {
        let body: unknown;
        stubHttp(GOOGLE, () => new Response("", { status: 429 }));
        stubHttp(PEREVOD, (_url, init) => {
            body = JSON.parse(String(init!.body));
            return perevodPage("добре");
        });

        expect(await translate('say "hi" \\ bye')).toBe("добре");
        expect(body).toEqual({ text: 'say "hi" \\ bye' });
    });
});

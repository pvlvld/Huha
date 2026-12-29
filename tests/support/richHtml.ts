/** The HTML of a rich message, as far as the bot uses it. Rules: https://core.telegram.org/bots/api#rich-html-style */
const TAGS = new Set(
    "h3 h4 p b i u s a br code table tr td blockquote details summary footer tg-spoiler tg-button tg-button-row".split(
        " ",
    ),
);
const LIMIT = 32768;

export interface IRichButton {
    text: string;
    data?: string;
    url?: string;
    style?: string;
}

const unescape = (text: string) =>
    text.replace(
        /&(lt|gt|quot|amp);/g,
        (_, name: string) => ({ lt: "<", gt: ">", quot: '"', amp: "&" })[name]!,
    );

/** Says what Telegram would refuse, or nothing. */
export function richHtmlProblem(html: string): string | undefined {
    if (html.length > LIMIT) return "message is too long";
    const open: string[] = [];
    for (const part of html.split(/(<[^<>]*>)/)) {
        if (!/^<.*>$/s.test(part)) {
            if (/[<>]|&(?!(?:lt|gt|quot|amp|#\d+);)/.test(part)) return `not escaped: ${part}`;
            continue;
        }
        const [, closing, name] = /^<(\/?)([a-z0-9-]+)/.exec(part) ?? [];
        if (!TAGS.has(name)) return `unsupported tag ${part}`;
        if (name === "br") continue;
        if (!closing) open.push(name);
        else if (open.pop() !== name) return `unexpected ${part}`;
    }
    if (open.length) return `not closed: ${open.join()}`;
    for (const { text, data } of richButtons(html).flat()) {
        if (!text) return "a button without text";
        if (data !== undefined && Buffer.byteLength(data) > 64)
            return `BUTTON_DATA_INVALID: ${data}`;
    }
    return undefined;
}

/** The buttons row by row, those inside closed blocks too. */
export const richButtons = (html: string): IRichButton[][] =>
    [...html.matchAll(/<tg-button-row>(.*?)<\/tg-button-row>/gs)].map(([, row]) =>
        [...row.matchAll(/<tg-button ([^>]*)>(.*?)<\/tg-button>/gs)].map(([, attributes, text]) => {
            const attribute = (name: string) => {
                const value = new RegExp(`(?:^| )${name}="([^"]*)"`).exec(attributes)?.[1];
                return value === undefined ? undefined : unescape(value);
            };
            return {
                text: unescape(text),
                data: attribute("data"),
                url: attribute("url"),
                style: attribute("style"),
            };
        }),
    );

/** What the reader sees, without the buttons. */
export const richText = (html: string) =>
    unescape(
        html
            .replace(/<tg-button-row>.*?<\/tg-button-row>/gs, "\n")
            .replace(/<br>|<\/(?:p|h3|h4|tr|blockquote|summary|footer)>/g, "\n")
            .replace(/<[^>]*>/g, ""),
    ).trim();

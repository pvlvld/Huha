/**
 * What Telegram makes of a formatted text, or the error it would answer with.
 * Rules: https://core.telegram.org/bots/api#formatting-options. MarkdownV2 is not checked.
 * The docs want every "&" and ">" escaped, but Telegram's parser (TDLib, MessageEntity.cpp) reads a bare
 * one as text, so it passes here too.
 */
export function parseFormatted(source: string, mode?: string): IFormatted {
    if (mode === "HTML") return parseHtml(source);
    if (mode === "Markdown") return parseMarkdown(source);
    return { text: source, links: [] };
}

export interface IFormatted {
    /** The text as the reader sees it. */
    text: string;
    /** Targets of the inline links. */
    links: string[];
}

const refuse = (reason: string): never => {
    throw new Error(`Bad Request: can't parse entities: ${reason}`);
};

// Legacy mode: no nesting, and no escapes inside an entity.
function parseMarkdown(source: string): IFormatted {
    const links: string[] = [];
    let text = "";
    for (let i = 0; i < source.length; i++) {
        const char = source[i];
        if (char === "\\" && /^[_*`[]$/.test(source[i + 1] ?? "")) text += source[++i];
        else if (!"_*`[".includes(char)) text += char;
        else {
            const marker = source.startsWith("```", i) ? "```" : char === "[" ? "]" : char;
            const start = i + (marker === "```" ? 3 : 1);
            const end = source.indexOf(marker, start);
            if (end < 0) refuse(`can't find end of the entity starting at offset ${i}`);
            text += source.slice(start, end);
            i = end + marker.length - 1;
            if (char === "[" && source[i + 1] === "(") {
                const close = source.indexOf(")", i + 2);
                const url_end = close < 0 ? source.length : close;
                links.push(source.slice(i + 2, url_end));
                i = url_end;
            }
        }
    }
    return { text, links };
}

/** Every supported tag, with what its attributes must look like. */
const TAGS: Record<string, RegExp> = {
    ...Object.fromEntries(
        ["b", "strong", "i", "em", "u", "ins", "s", "strike", "del", "tg-spoiler", "pre"].map(
            (tag) => [tag, /^$/],
        ),
    ),
    span: /^ class="tg-spoiler"$/,
    a: /^ href=("[^"]*"|'[^']*')$/,
    "tg-emoji": /^ emoji-id="\d+"$/,
    "tg-time": /^ unix="\d+"( format="[^"]*")?$/,
    code: /^( class="language-[^"]+")?$/,
    blockquote: /^( expandable)?$/,
};

const ENTITIES: Record<string, string> = { lt: "<", gt: ">", amp: "&", quot: '"' };

function unescapeHtml(text: string) {
    return text.replace(/&(?:(lt|gt|amp|quot)|#(\d+)|#x([\da-fA-F]+));/g, (_, name, dec, hex) =>
        name ? ENTITIES[name] : String.fromCodePoint(parseInt(dec ?? hex, dec ? 10 : 16)),
    );
}

function parseHtml(source: string): IFormatted {
    const links: string[] = [];
    const open: string[] = [];
    let text = "";
    // Text and tags alternate: tags are at the odd places.
    source.split(/(<\/?[a-z][^<>]*>)/i).forEach((part, index) => {
        if (index % 2 === 0) {
            if (part.includes("<")) refuse("unescaped <");
            text += unescapeHtml(part);
            return;
        }
        const [, closing, name, attributes] = /^<(\/?)([\w-]+)(.*)>$/s.exec(part)!;
        if (closing) {
            if (attributes || open.pop() !== name) refuse(`unmatched end tag "${name}"`);
            return;
        }
        if (!Object.hasOwn(TAGS, name) || !TAGS[name].test(attributes))
            refuse(`unsupported start tag "${part}"`);
        const inCode = open.includes("code") || open.includes("pre");
        if (
            (inCode && !(name === "code" && open.at(-1) === "pre")) ||
            ((name === "a" || name === "blockquote") && open.includes(name))
        )
            refuse(`"${name}" can't be nested here`);
        if (name === "a") links.push(unescapeHtml(attributes.slice(' href="'.length, -1)));
        open.push(name);
    });
    if (open.length) refuse(`can't find end tag corresponding to start tag "${open.at(-1)}"`);
    return { text, links };
}

import Escape from "./escape";

/** A mention that works whether or not the user has a username. */
export const userLink = {
    // Legacy Markdown takes no escapes inside a link's text, and "]" ends it: each one is left outside.
    markdown: (name: string, user_id: number | string) =>
        name
            .split("]")
            .map((part) => part && `[${part}](tg://user?id=${user_id})`)
            .join("]"),
    html: (name: string, user_id: number | string) =>
        `<a href="tg://user?id=${user_id}">${Escape.html(name)}</a>`,
};

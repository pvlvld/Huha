import Escape from "./escape";

/** A mention that works whether or not the user has a username. */
export const userLink = {
    html: (name: string, user_id: number | string) =>
        `<a href="tg://user?id=${user_id}">${Escape.html(name)}</a>`,
};

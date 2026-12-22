import Escape from "./escape.js";

const getUserNameLink = {
    markdown: (name: string, username: string | undefined | null, user_id: number | string) => {
        return `[${Escape.markdownV1(name)}](tg://user?id=${user_id})`;
    },
    html: (name: string, username: string | undefined | null, user_id: number | string) => {
        return `<a href="tg://user?id=${user_id}">${Escape.html(name)}</a>`;
    },
};

export default getUserNameLink;

import Escape from "./escape.js";

const getUserNameLink = {
    markdown: (name: string, username: string | undefined | null, user_id: number | string) => {
        return `[${Escape.markdownV1(name)}](${
            username && username !== "null" ? `tg://user?id=${user_id}` : `https://${username}.t.me`
        })`;
    },
    html: (name: string, username: string | undefined | null, user_id: number | string) => {
        return `<a href="${
            username && username !== "null" ? `tg://user?id=${user_id}` : `https://${username}.t.me`
        }">${Escape.html(name)}</a>`;
    },
};

export default getUserNameLink;

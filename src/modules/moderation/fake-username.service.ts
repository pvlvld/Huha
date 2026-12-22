import type { GroupTextContext } from "../../core/context";
import getUserNameLink from "../../core/getUsernameLink";
import { fakeUsernameText } from "./moderation.texts";

/** A link shown as "@name" that leads somewhere else, in a chat that removes those. */
export function hasFakeUsername(ctx: GroupTextContext) {
    return (
        ctx.chat.settings.del_fake_username &&
        ctx.entities("text_link").some((entity) => entity.text.startsWith("@"))
    );
}

export function removeFakeUsername(ctx: GroupTextContext) {
    const { full_name, username, id } = ctx.from;
    ctx.reply(fakeUsernameText(getUserNameLink.html(full_name, username, id)), {
        parse_mode: "HTML",
        link_preview_options: { is_disabled: true },
    }).catch(() => {});
    ctx.deleteMessage().catch(() => {});
}

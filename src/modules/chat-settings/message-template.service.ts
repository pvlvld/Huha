import type { MyContext } from "../../core/context";
import Escape from "../../core/escape";

/** A link to the sender of the update, as HTML. */
function clickableName({ from }: MyContext) {
    if (!from) return "";
    return `<a href="tg://user?id=${from.id}">${Escape.html(from.full_name)}</a>`;
}

export function insertMessageTemplate(message: string, ctx: MyContext): string {
    // A function, so that "$&" and the like in a name are not read as replacement patterns.
    return message.replaceAll("%NAME%", () => clickableName(ctx));
}

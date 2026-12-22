import { MyContext } from "../types/context";
import Escape from "../utils/escape.js";

export function getClickableName(ctx: MyContext): string {
    if (!ctx.from) return "";
    return `<a href="tg://user?id=${ctx.from?.id}">${Escape.html(ctx.from.full_name)}</a>`;
}

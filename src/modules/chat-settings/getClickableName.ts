import { MyContext } from "../../core/context";
import Escape from "../../core/escape";

export function getClickableName(ctx: MyContext): string {
    if (!ctx.from) return "";
    return `<a href="tg://user?id=${ctx.from?.id}">${Escape.html(ctx.from.full_name)}</a>`;
}

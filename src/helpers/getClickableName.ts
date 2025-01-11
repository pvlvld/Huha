import { MyContext } from "../types/context";

export function getClickableName(ctx: MyContext): string {
    if (!ctx.from) return "";
    return `<a href="tg://user?id=${ctx.from?.id}">${ctx.from.full_name.replace(/[\[\]]/g, " ")}</a>`;
}

import { MyContext } from "../core/context";

export function getClickableName(ctx: MyContext): string {
    if (!ctx.from) return "";
    return `[${ctx.from.full_name.replace(/[\[\]]/g, " ")}](tg://user?id=${ctx.from?.id})`;
}

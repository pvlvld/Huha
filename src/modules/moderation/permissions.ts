import type { MyGroupContext } from "../../core/context";
import { isFromAdmin } from "../chats";

const answers = new WeakMap<MyGroupContext, Promise<boolean>>();

/** True for an admin in a chat that leaves admins alone. Admin status is looked up once per update. */
export function isExempt(ctx: MyGroupContext): boolean | Promise<boolean> {
    return ctx.chat.settings.ignore_admins && isSenderAdmin(ctx);
}

export function isSenderAdmin(ctx: MyGroupContext): Promise<boolean> {
    let answer = answers.get(ctx);
    if (!answer) answers.set(ctx, (answer = isFromAdmin(ctx)));
    return answer;
}

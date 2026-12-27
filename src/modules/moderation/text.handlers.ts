import type { MiddlewareFn } from "grammy";
import type { GroupTextContext, MyContext } from "../../core/context";
import { isLanguageChecked, removeRussian } from "./language-check.service";
import { isExempt } from "./permissions";

const done = async () => {};

/**
 * The checks of a message with words in it, in order.
 * True if nothing else should look at the message: slow mode and CAS still apply otherwise.
 */
export async function textHandler(
    ctx: GroupTextContext,
    reactions: MiddlewareFn<MyContext>,
): Promise<boolean> {
    await reactions(ctx, done);

    if (!isLanguageChecked(ctx) || (await isExempt(ctx))) return false;

    return removeRussian(ctx, ctx.txt?.toLowerCase() ?? "");
}

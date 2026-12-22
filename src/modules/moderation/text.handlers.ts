import type { MiddlewareFn } from "grammy";
import type { GroupTextContext, MyContext } from "../../core/context";
import { hasFakeUsername, removeFakeUsername } from "./fake-username.service";
import { isLanguageChecked, removeRussian } from "./language-check.service";
import { isExempt } from "./permissions";
import { isSpam, removeLanguageCheckedSpam } from "./spam-links.service";

const done = async () => {};

/**
 * The checks of a message with words in it, in order. `reactions` runs for what is not spam.
 * True if nothing else should look at the message: slow mode and CAS still apply otherwise.
 */
export async function textHandler(
    ctx: GroupTextContext,
    reactions: MiddlewareFn<MyContext>,
): Promise<boolean> {
    const text = ctx.txt?.toLowerCase() ?? "";

    if (isSpam(ctx, text)) {
        ctx.deleteMessage().catch(() => {});
        return false;
    }

    await reactions(ctx, done);

    // Not part of the language filter, so checked before its settings. Admins are exempt the same way.
    if (hasFakeUsername(ctx) && !(await isExempt(ctx))) {
        removeFakeUsername(ctx);
        return true;
    }

    if (!isLanguageChecked(ctx) || (await isExempt(ctx))) return false;

    return removeRussian(ctx, text) || removeLanguageCheckedSpam(ctx, text);
}

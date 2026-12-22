import { Composer } from "grammy";
import config from "../../config";
import type { MyContext } from "../../core/context";

/** Emoji on group messages. Moderation runs it, so that removed spam gets none. */
export function createTextReactions() {
    const composer = new Composer<MyContext>();

    composer.use((ctx, next) => {
        const text = ctx.txt!;
        const react = (emoji: "🔥" | "❤" | "👀") => void ctx.react(emoji).catch(() => {});

        if (/^смерть р(у|о)сні(!|.)?$/i.test(text)) react("🔥");
        if (config.HEART_REACTION_USER_IDS.includes(ctx.msg!.from!.id)) react("❤");

        const author = config.AUTHOR_USERNAME?.toLowerCase();
        if (author) {
            const lower = text.toLowerCase();
            if (lower === `@${author}`) react("❤");
            if (lower.includes(author)) react("👀");
        }
        return next();
    });

    return composer;
}

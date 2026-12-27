import { Composer } from "grammy";
import config from "../../config";
import type { MyContext } from "../../core/context";

/** Emoji on group messages. Moderation runs it before its checks, so a message about to be removed can get one too. */
export function createTextReactions() {
    const composer = new Composer<MyContext>();

    const author = config.AUTHOR_USERNAME?.toLowerCase();

    composer.use((ctx, next) => {
        const text = ctx.txt!;
        const react = (emoji: "🔥" | "❤" | "👀") => void ctx.react(emoji).catch(() => {});

        if (/^смерть р(у|о)сні(!|.)?$/i.test(text)) react("🔥");
        if (config.HEART_REACTION_USER_IDS.includes(ctx.msg!.from!.id)) react("❤");

        if (author) {
            const lower = text.toLowerCase();
            if (lower === `@${author}`) react("❤");
            if (lower.includes(author)) react("👀");
        }
        return next();
    });

    return composer;
}

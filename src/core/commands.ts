import type { HearsContext, MiddlewareFn } from "grammy";
import type { MyContext } from "./context";

/** The prefix of the bot's own commands, as in "!ban". */
export const ALIAS = "!";

export function getCommandRegExp(command: string): RegExp {
    // Not \b: it knows ASCII only, so "!delі" would still run "!del".
    return new RegExp(`^(${ALIAS}${command})(?!\\S)`, "i");
}

/**
 * `!name` commands that one permission guards, found by the first word of the message. It matches what
 * `hears(getCommandRegExp(name))` does, without a RegExp per command. A sender who may not use it passes on.
 */
export function bangCommands<C extends MyContext>(
    may: (ctx: C) => boolean | Promise<boolean>,
    commands: Record<string, (ctx: HearsContext<C>) => unknown>,
): MiddlewareFn<C> {
    const byWord = new Map(
        Object.entries(commands).map(([name, run]) => [(ALIAS + name).toLowerCase(), run]),
    );
    return async (ctx, next) => {
        // What `hears` reads: new messages and channel posts, not edits.
        const message = ctx.message ?? ctx.channelPost;
        const text = message?.text ?? message?.caption;
        const run = text?.startsWith(ALIAS)
            ? byWord.get(text.split(/\s/, 1)[0].toLowerCase())
            : undefined;
        if (!run || !(await may(ctx))) return next();
        await run(ctx as HearsContext<C>);
    };
}

/** Whether something is written after a "/command": such a message is an ordinary one too. */
export const hasExtraText = (ctx: MyContext) => !/^\/\w+(@\w+)?\s*$/.test(ctx.txt ?? "");

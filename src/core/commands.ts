import type { MyContext } from "./context";

/** The prefix of the bot's own commands, as in "!ban". */
export const ALIAS = "!";

export function getCommandRegExp(command: string): RegExp {
    // Not \b: it knows ASCII only, so "!delі" would still run "!del".
    return new RegExp(`^(${ALIAS}${command})(?!\\S)`, "i");
}

/** Whether something is written after a "/command": such a message is an ordinary one too. */
export const hasExtraText = (ctx: MyContext) => !/^\/\w+(@\w+)?\s*$/.test(ctx.txt ?? "");

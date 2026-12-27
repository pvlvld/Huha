import { BotError, GrammyError } from "grammy";
import config from "../config";

/**
 * Printed whole, grammY's errors show the request or the update they came from, people's messages included.
 * Those must never reach the log.
 */
function withoutContent(value: unknown): unknown {
    if (value instanceof BotError) return withoutContent(value.error);
    return value instanceof GrammyError ? value.stack : value;
}

// Wrappers, not references: whoever replaces a console method (a test, a process manager) is still heard.
export const logger = {
    debug: (...args: unknown[]) => {
        if (config.DEBUG) console.debug(...args.map(withoutContent));
    },
    info: (...args: unknown[]) => console.log(...args.map(withoutContent)),
    error: (...args: unknown[]) => console.error(...args.map(withoutContent)),
};

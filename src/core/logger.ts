import config from "../config";

// Wrappers, not references: whoever replaces a console method (a test, a process manager) is still heard.
export const logger = {
    debug: (...args: unknown[]) => {
        if (config.DEBUG) console.debug(...args);
    },
    info: (...args: unknown[]) => console.log(...args),
    warn: (...args: unknown[]) => console.warn(...args),
    error: (...args: unknown[]) => console.error(...args),
};

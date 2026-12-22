const requiredEnv = ["BOT_TOKEN", "DATABASE_URL", "DADDY"] as const;

/** Unset and empty both mean that the feature is off. `parse` returns undefined for a malformed value. */
function optional<T>(
    name: string,
    format: string,
    parse: (value: string) => T | undefined,
): T | undefined {
    const value = process.env[name]?.trim();
    if (!value) return;
    const parsed = parse(value);
    if (parsed === undefined)
        throw new Error(`Invalid .env: ${name} must be ${format}, got: ${value}`);
    return parsed;
}

function parseId(value: string, pattern: RegExp) {
    const id = Number(value);
    return pattern.test(value) && Number.isSafeInteger(id) ? id : undefined;
}

const USER_ID = /^[1-9]\d*$/;
const CHAT_ID = /^-[1-9]\d*$/;

function parseUserIds(value: string) {
    const ids = value.split(",").map((id) => parseId(id.trim(), USER_ID));
    return ids.every((id) => id !== undefined) ? (ids as number[]) : undefined;
}

// Not through `optional`: its message repeats the value, and this one may hold a password.
function redisUrl() {
    const value = process.env.REDIS_URL?.trim();
    if (value && !/^rediss?:\/\//.test(value))
        throw new Error("Invalid .env: REDIS_URL must be a redis:// or rediss:// URL");
    return value || undefined;
}

function parseConfig() {
    for (const name of requiredEnv) {
        if (!process.env[name]?.trim()) throw new Error(`Invalid .env: ${name} is missing`);
    }
    const owner = parseId(process.env.DADDY!.trim(), USER_ID);
    if (owner === undefined)
        throw new Error(`Invalid .env: DADDY must be a user id, got: ${process.env.DADDY}`);

    return Object.freeze({
        BOT_TOKEN: process.env.BOT_TOKEN!,
        DATABASE_URL: process.env.DATABASE_URL!,
        /** The bot owner's user id. */
        DADDY: owner,
        /** Time every update and print the media checks. */
        DEBUG: process.env.DEBUG === "true" || process.argv.includes("DEBUG"),
        /** Log every database query. Any non-empty DEBUG turns it on. */
        DB_DEBUG: !!process.env.DEBUG,
        PRODUCTION: process.env.NODE_ENV === "production",
        /** Unset: the local socket in production, localhost otherwise. */
        REDIS_URL: redisUrl(),
        /** The chat whose admins may use !ban, !unban and !mute. */
        PRIVILEGED_CHAT_ID: optional(
            "PRIVILEGED_CHAT_ID",
            "a group id such as -1001234567890",
            (v) => parseId(v, CHAT_ID),
        ),
        /** Users whose every message gets a heart. */
        HEART_REACTION_USER_IDS: Object.freeze(
            optional("HEART_REACTION_USER_IDS", "user ids separated by commas", parseUserIds) ?? [],
        ),
        /** Without "@". Mentions get a reaction, help texts name them as the contact. */
        AUTHOR_USERNAME: optional("AUTHOR_USERNAME", "a Telegram username", (v) =>
            /^@?\w{4,32}$/.test(v) ? v.replace("@", "") : undefined,
        ),
    });
}

const config = parseConfig();

export default config;

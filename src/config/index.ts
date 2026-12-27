/** The author of the bot: mentions get a reaction. */
export const AUTHOR_USERNAME = "pvlvld";

const requiredEnv = ["BOT_TOKEN", "DATABASE_URL", "DADDY"] as const;

function parseId(value: string, pattern: RegExp) {
    const id = Number(value);
    return pattern.test(value) && Number.isSafeInteger(id) ? id : undefined;
}

const USER_ID = /^[1-9]\d*$/;

// The message does not repeat the value: it may hold a password.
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
        /** Whom help texts name as the contact, without "@". Unset: nobody. */
        SUPPORT_USERNAME: process.env.SUPPORT_USERNAME?.trim().replace(/^@/, "") || undefined,
        PRODUCTION: process.env.NODE_ENV === "production",
        /** Unset: the local socket in production, localhost otherwise. */
        REDIS_URL: redisUrl(),
    });
}

const config = parseConfig();

export default config;

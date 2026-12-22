import dotenv from "dotenv";
dotenv.config();

// fuck that shit

const requiredEnv = [
    "BOT_TOKEN",
    "DATABASE_URL",
    "DADDY",
] as const;

let _log_lvl = 0;
const LOG_LVL = {
    get: () => {
        return _log_lvl;
    },
    set: (lvl: number) => {
        _log_lvl = lvl;
        return _log_lvl;
    },
};

class ADV_TEXT {
    private _text: string | undefined = undefined;

    get() {
        return this._text;
    }

    set(text: string) {
        this._text = text;
    }
}

type ICfg = Record<(typeof requiredEnv)[number], string> & {
    IGNORE_IDS: number[];
    /** The chat whose admins may use !ban, !unban and !mute. */
    PRIVILEGED_CHAT_ID: number | undefined;
    /** Users whose every message gets a heart. */
    HEART_REACTION_USER_IDS: number[];
    /** Without "@". Mentions get a reaction, help texts name them as the contact. */
    AUTHOR_USERNAME: string | undefined;
    /** Greeting of newcomers, by chat id. */
    WELCOME_MESSAGES: Record<string, string>;
    LOG_LVL: typeof LOG_LVL;
    ADV_TEXT: ADV_TEXT;
};

/** Unset and empty both mean that the feature is off. `parse` returns undefined for a malformed value. */
function optional<T>(name: string, format: string, parse: (value: string) => T | undefined): T | undefined {
    const value = process.env[name]?.trim();
    if (!value) return;
    const parsed = parse(value);
    if (parsed === undefined) throw new Error(`Bruh, fix your .env! ${name} must be ${format}, got: ${value}`);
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

function parseWelcomeMessages(value: string) {
    try {
        const messages: unknown = JSON.parse(value);
        if (!messages || typeof messages !== "object" || Array.isArray(messages)) return;
        const isValid = Object.entries(messages).every(
            ([id, text]) => CHAT_ID.test(id) && typeof text === "string" && text
        );
        return isValid ? (messages as Record<string, string>) : undefined;
    } catch {}
}

function getCfg() {
    const cfg = {} as ICfg;

    for (const e of requiredEnv) {
        if (e in process.env) {
            cfg[e] = process.env[e]!;
            continue;
        }
        throw new Error(`Bruh, fix your .env! Where's the ${e}?`);
    }
    cfg.IGNORE_IDS = [1087968824, 136817688, 777000, -1];
    cfg.PRIVILEGED_CHAT_ID = optional("PRIVILEGED_CHAT_ID", "a group id such as -1001234567890", (v) =>
        parseId(v, CHAT_ID)
    );
    cfg.HEART_REACTION_USER_IDS =
        optional("HEART_REACTION_USER_IDS", "user ids separated by commas", parseUserIds) ?? [];
    cfg.AUTHOR_USERNAME = optional("AUTHOR_USERNAME", "a Telegram username", (v) =>
        /^@?\w{4,32}$/.test(v) ? v.replace("@", "") : undefined
    );
    cfg.WELCOME_MESSAGES =
        optional("WELCOME_MESSAGES", 'a JSON object such as {"-1001234567890":"Hello, %NAME%!"}', parseWelcomeMessages) ??
        {};
    /** 5m */
    cfg.LOG_LVL = LOG_LVL;
    cfg.ADV_TEXT = new ADV_TEXT();

    return Object.freeze(cfg);
}

const cfg = getCfg();

export default cfg;

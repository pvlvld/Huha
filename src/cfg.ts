import dotenv from "dotenv";
dotenv.config();

// fuck that shit

const requiredEnv = [
    "BOT_TOKEN",
    "DATABASE_URL",
    "DADDY",
    "RU_RAID",
    "RU_USERNAMES",
    "RU_NAMES",
    "RU_STARTS",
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
    LOG_LVL: typeof LOG_LVL;
    ADV_TEXT: ADV_TEXT;
};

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
    /** 5m */
    cfg.LOG_LVL = LOG_LVL;
    cfg.ADV_TEXT = new ADV_TEXT();

    return Object.freeze(cfg);
}

const cfg = getCfg();

export default cfg;

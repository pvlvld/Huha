import * as dotenv from "dotenv";
dotenv.config({ path: `./.env`, quiet: true });

export const IS_DEBUG = (): boolean =>
    process.env.DEBUG === "true" || process.argv.includes("DEBUG");

export const ALIAS = "!";

/** Time To Live in ms. */
export const DEFAULT_TTL = 30000;

export const DADDY = parseInt(process.env.DADDY || "-1", 10);

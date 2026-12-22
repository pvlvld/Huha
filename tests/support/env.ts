/** The bot owner in tests: `DADDY` in the source. Owner-only commands check this id. */
export const OWNER_ID = 900_000_001;

/** Forced over the real environment, so tests give the same result on every machine. */
export const TEST_ENV = {
    NODE_ENV: "test",
    TZ: "UTC",
    BOT_TOKEN: "100000001:TEST-TOKEN",
    DADDY: String(OWNER_ID),
    // Substrings of names and usernames that get a user banned (see src/handlers/userHandler.ts).
    RU_USERNAMES: "badusername|worseusername",
    RU_NAMES: "bad name|worse name",
    RU_RAID: "raid",
    RU_STARTS: "start",
    // Any non-empty value turns on logging in src/db.
    DEBUG: "",
    // Without it, utils/getPublicIP.ts asks an external service.
    IP: "127.0.0.1",
};

/** The bot owner in tests: `DADDY` in the source. Owner-only commands check this id. */
export const OWNER_ID = 900_000_001;

// Fake values for the optional variables, see .env.example.
export const HEART_USER_ID = 900_000_002;
export const AUTHOR_USERNAME = "Test_Author";

/** Forced over the real environment, so tests give the same result on every machine. */
export const TEST_ENV = {
    NODE_ENV: "test",
    TZ: "UTC",
    BOT_TOKEN: "100000001:TEST-TOKEN",
    DADDY: String(OWNER_ID),
    // Any non-empty value turns on logging in the repositories.
    DEBUG: "",
    HEART_REACTION_USER_IDS: String(HEART_USER_ID),
    AUTHOR_USERNAME,
};

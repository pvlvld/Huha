/** The bot owner in tests: `DADDY` in the source. Owner-only commands check this id. */
export const OWNER_ID = 900_000_001;

// Fake values for the optional variables, see .env.example.
export const PRIVILEGED_CHAT_ID = -1_003_000_000_100;
export const WELCOME_CHAT_ID = -1_003_000_000_101;
export const HEART_USER_ID = 900_000_002;
export const AUTHOR_USERNAME = "Test_Author";

/** Forced over the real environment, so tests give the same result on every machine. */
export const TEST_ENV = {
    NODE_ENV: "test",
    TZ: "UTC",
    BOT_TOKEN: "100000001:TEST-TOKEN",
    DADDY: String(OWNER_ID),
    // Any non-empty value turns on logging in src/db.
    DEBUG: "",
    // Without it, utils/getPublicIP.ts asks an external service.
    IP: "127.0.0.1",
    PRIVILEGED_CHAT_ID: String(PRIVILEGED_CHAT_ID),
    HEART_REACTION_USER_IDS: String(HEART_USER_ID),
    AUTHOR_USERNAME,
    WELCOME_MESSAGES: JSON.stringify({
        [WELCOME_CHAT_ID]: '%NAME%, read the <a href="https://example.com/rules">rules</a>.',
    }),
};

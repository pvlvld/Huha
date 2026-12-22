import { afterEach, describe, expect, test } from "bun:test";
import { TEST_ENV } from "../../support/env";

afterEach(() => void Object.assign(process.env, TEST_ENV));

let copies = 0;
/** A new copy of a module that reads the environment while it loads. */
const load = (path: string) => import(`${path}?copy=${++copies}`);

describe("cfg", () => {
    const loadCfg = async () => (await load("../../../src/config/index.ts")).default;

    for (const name of ["BOT_TOKEN", "DATABASE_URL", "DADDY"]) {
        test(`refuses to start without ${name} and says which variable is missing`, async () => {
            const saved = process.env[name];
            delete process.env[name];
            try {
                await expect(loadCfg()).rejects.toThrow(name);
            } finally {
                process.env[name] = saved;
            }
        });
    }

    test.each([
        ["BOT_TOKEN", ""],
        ["DATABASE_URL", "  "],
        ["DADDY", ""],
        ["DADDY", "abc"],
        ["DADDY", "-100"],
        ["DADDY", "12abc"],
    ])("refuses to start with %s=%p and says which variable is wrong", async (name, value) => {
        const saved = process.env[name];
        process.env[name] = value;
        try {
            await expect(loadCfg()).rejects.toThrow(name);
        } finally {
            process.env[name] = saved;
        }
    });

    test("takes the values from the environment", async () => {
        expect(await loadCfg()).toMatchObject({
            BOT_TOKEN: TEST_ENV.BOT_TOKEN,
            DADDY: Number(TEST_ENV.DADDY),
        });
    });

    test("takes an optional Redis URL and does not repeat a bad one", async () => {
        try {
            expect(await loadCfg()).toMatchObject({ REDIS_URL: undefined });
            process.env.REDIS_URL = "redis://:secret@example.org:6379";
            expect(await loadCfg()).toMatchObject({ REDIS_URL: process.env.REDIS_URL });
            process.env.REDIS_URL = "example.org:secret";
            const error = await loadCfg().catch((e: Error) => e);
            expect(String(error)).toContain("REDIS_URL");
            expect(String(error)).not.toContain("secret");
        } finally {
            delete process.env.REDIS_URL;
        }
    });

    test("cannot be changed later", async () => {
        const cfg = await loadCfg();

        expect(() => Object.assign(cfg, { BOT_TOKEN: "other" })).toThrow(TypeError);
    });
});

describe("optional cfg variables", () => {
    const NAMES = [
        "PRIVILEGED_CHAT_ID",
        "HEART_REACTION_USER_IDS",
        "AUTHOR_USERNAME",
    ] as const;
    const loadCfg = async () => (await load("../../../src/config/index.ts")).default;

    test.each([undefined, ""])("%p turns every feature off", async (value) => {
        for (const name of NAMES) {
            if (value === undefined) delete process.env[name];
            else process.env[name] = value;
        }
        expect(await loadCfg()).toMatchObject({
            PRIVILEGED_CHAT_ID: undefined,
            HEART_REACTION_USER_IDS: [],
            AUTHOR_USERNAME: undefined,
        });
    });

    test("lists may have spaces and a username may start with @", async () => {
        process.env.HEART_REACTION_USER_IDS = "1, 2";
        process.env.AUTHOR_USERNAME = "@Test_Author";
        expect(await loadCfg()).toMatchObject({
            HEART_REACTION_USER_IDS: [1, 2],
            AUTHOR_USERNAME: "Test_Author",
        });
    });

    test.each([
        ["PRIVILEGED_CHAT_ID", "100"],
        ["PRIVILEGED_CHAT_ID", "my chat"],
        ["HEART_REACTION_USER_IDS", "1,x"],
        ["AUTHOR_USERNAME", "two words"],
    ])("%s=%s stops the start and names the variable", async (name, value) => {
        process.env[name] = value;
        await expect(loadCfg()).rejects.toThrow(name);
    });
});

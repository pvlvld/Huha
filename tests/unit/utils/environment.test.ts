import { afterEach, describe, expect, test } from "bun:test";
import { getPublicIP } from "../../../src/utils/getPublicIP";
import { TEST_ENV } from "../../support/env";
import { stubHttp } from "../../support/network";

afterEach(() => void Object.assign(process.env, TEST_ENV));

let copies = 0;
/** A new copy of a module that reads the environment while it loads. */
const load = (path: string) => import(`${path}?copy=${++copies}`);

describe("getPublicIP", () => {
    const SERVICE = "https://ifconfig.me/ip";

    test("prefers the IP variable and then makes no request", async () => {
        process.env.IP = "192.0.2.10";

        expect(await getPublicIP()).toBe("192.0.2.10");
    });

    test("asks the external service when the variable is not set", async () => {
        delete process.env.IP;
        stubHttp(SERVICE, () => new Response("192.0.2.20"));

        expect(await getPublicIP()).toBe("192.0.2.20");
    });

    test("fails instead of returning an error page", async () => {
        delete process.env.IP;
        stubHttp(SERVICE, () => new Response("<html>Bad gateway</html>", { status: 502 }));

        await expect(getPublicIP()).rejects.toThrow("Can`t get an ip");
    });
});

describe("cfg", () => {
    const loadCfg = async () => (await load("../../../src/cfg")).default;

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

    test("takes the values from the environment, also empty ones", async () => {
        const saved = process.env.DATABASE_URL;
        process.env.DATABASE_URL = "";
        try {
            expect(await loadCfg()).toMatchObject({ BOT_TOKEN: TEST_ENV.BOT_TOKEN, DATABASE_URL: "" });
        } finally {
            process.env.DATABASE_URL = saved;
        }
    });

    test("cannot be changed later, except for the advertisement text", async () => {
        const cfg = await loadCfg();

        expect(() => void (cfg.BOT_TOKEN = "other")).toThrow(TypeError);
        expect(cfg.ADV_TEXT.get()).toBeUndefined();
        cfg.ADV_TEXT.set("Read more books");
        expect(cfg.ADV_TEXT.get()).toBe("Read more books");
    });
});

describe("optional cfg variables", () => {
    const NAMES = [
        "PRIVILEGED_CHAT_ID",
        "HEART_REACTION_USER_IDS",
        "AUTHOR_USERNAME",
        "WELCOME_MESSAGES",
    ] as const;
    const loadCfg = async () => (await load("../../../src/cfg")).default;

    test.each([undefined, ""])("%p turns every feature off", async (value) => {
        for (const name of NAMES) {
            if (value === undefined) delete process.env[name];
            else process.env[name] = value;
        }
        expect(await loadCfg()).toMatchObject({
            PRIVILEGED_CHAT_ID: undefined,
            HEART_REACTION_USER_IDS: [],
            AUTHOR_USERNAME: undefined,
            WELCOME_MESSAGES: {},
        });
    });

    test("lists may have spaces and a username may start with @", async () => {
        process.env.HEART_REACTION_USER_IDS = "1, 2";
        process.env.AUTHOR_USERNAME = "@Test_Author";
        expect(await loadCfg()).toMatchObject({ HEART_REACTION_USER_IDS: [1, 2], AUTHOR_USERNAME: "Test_Author" });
    });

    test.each([
        ["PRIVILEGED_CHAT_ID", "100"],
        ["PRIVILEGED_CHAT_ID", "my chat"],
        ["HEART_REACTION_USER_IDS", "1,x"],
        ["AUTHOR_USERNAME", "two words"],
        ["WELCOME_MESSAGES", "{"],
        ["WELCOME_MESSAGES", "[]"],
        ["WELCOME_MESSAGES", '{"chat":"hi"}'],
        ["WELCOME_MESSAGES", '{"-100":5}'],
    ])("%s=%s stops the start and names the variable", async (name, value) => {
        process.env[name] = value;
        await expect(loadCfg()).rejects.toThrow(name);
    });
});

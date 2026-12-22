import { afterEach, describe, expect, setSystemTime, test } from "bun:test";
import { getPublicIP } from "../../../src/utils/getPublicIP";
import { TEST_ENV } from "../../support/env";
import { stubHttp } from "../../support/network";

afterEach(() => void Object.assign(process.env, TEST_ENV));

let copies = 0;
/** A new copy of a module that reads the environment or the clock while it loads. */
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

describe("getTimeUntilNextDay", () => {
    test("counts from the moment the bot started to midnight", async () => {
        setSystemTime(new Date("2030-01-31T22:30:00Z"));
        const { default: untilNextDay } = await load("../../../src/utils/getTimeUntilNextDay");

        expect(untilNextDay.seconds()).toBe(5400);
        expect(untilNextDay.milliseconds()).toBe(5_400_000);
    });

    // BUG?: both times are read once, when the module loads. A bot that started at 22:30 thinks that it is always
    // 90 minutes until midnight, so what should live "until the next day" lives for a random time instead.
    test("does not notice that time passes", async () => {
        setSystemTime(new Date("2030-01-31T22:30:00Z"));
        const { default: untilNextDay } = await load("../../../src/utils/getTimeUntilNextDay");

        setSystemTime(new Date("2030-02-05T08:00:00Z"));

        expect(untilNextDay.seconds()).toBe(5400);
    });

    // BUG?: the milliseconds are rounded instead of the seconds, so the result has a fraction.
    test("seconds are not whole", async () => {
        setSystemTime(new Date("2030-01-31T23:59:58.500Z"));
        const { default: untilNextDay } = await load("../../../src/utils/getTimeUntilNextDay");

        expect(untilNextDay.seconds()).toBe(1.5);
    });
});

/**
 * Runs before every test file (once per file, because the suite runs with --isolate).
 * It makes the source safe to import: fake env values, no .env file, no network, no real services.
 */
import { afterEach, beforeEach, jest, mock, setSystemTime } from "bun:test";
import { createRequire } from "node:module";
import { services } from "./mode";
import { takeFaults } from "./faults";
import { clearHttpStubs, installNetworkGuard } from "./network";
import { TEST_ENV } from "./env";

Object.assign(process.env, TEST_ENV, {
    // Nothing listens on port 1. Unit tests use a fake client and never open a connection.
    DATABASE_URL: services?.databaseUrl ?? "postgresql://nobody:nothing@127.0.0.1:1/none",
});

// consts/const.ts and cfg.ts call dotenv.config(), which would add variables from a real .env file.
mock.module("dotenv", () => ({
    config: () => ({ parsed: {} }),
    default: { config: () => ({ parsed: {} }) },
}));

installNetworkGuard(services ? [Number(services.redis.port), Number(services.database.port)] : []);

const require = createRequire(import.meta.url);
let resetFakes = () => {};

if (services) {
    // src/db/redis.ts hardcodes localhost:6379, so the client itself is redirected.
    const RealRedis = require("ioredis").Redis;
    const { hostname, port, username, password } = services.redis;
    class TestRedis extends RealRedis {
        constructor(options: { db?: number }) {
            super({ host: hostname, port: Number(port), username, password, db: options.db });
        }
    }
    mock.module("ioredis", () => ({ default: TestRedis, Redis: TestRedis }));
} else {
    const prisma = require("@prisma/client");
    const { createFakePrisma, resetFakeDb } = await import("./fakePrisma");
    const { FakeRedis, redisStore } = await import("./fakeRedis");
    resetFakes = () => {
        resetFakeDb();
        redisStore.clear();
    };
    function PrismaClient() {
        return createFakePrisma();
    }
    mock.module("@prisma/client", () => ({ ...prisma, PrismaClient }));
    mock.module("ioredis", () => ({ default: FakeRedis, Redis: FakeRedis }));
}

const file = Bun.main;

beforeEach(() => {
    if (Bun.main !== file) {
        throw new Error(
            "Test files must not share modules. Use `bun run test` or `bun test --isolate`.",
        );
    }
});

afterEach(() => {
    jest.useRealTimers();
    setSystemTime();
    clearHttpStubs();
    resetFakes();
    const faults = takeFaults();
    if (faults.length) throw new Error(faults.join("\n"));
});

import { EventEmitter } from "node:events";
import { Readable } from "node:stream";
import { fault } from "./faults";

/** Expiry follows Date.now(), so `setSystemTime` and fake timers move it. */
const store = new Map<string, { value: string; expiresAt: number }>();

export const redisStore = {
    keys: (): string[] => [...store.keys()].filter((key) => read(key) !== undefined),
    get: (key: string): string | undefined => read(key)?.value,
    set: (key: string, value: string, ttlSeconds = Infinity): void => {
        store.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
    },
    /** Remaining seconds, or undefined when the key does not exist. */
    ttl: (key: string): number | undefined => {
        const entry = read(key);
        return entry && Math.round((entry.expiresAt - Date.now()) / 1000);
    },
    clear: (): void => store.clear(),
};

function read(key: string) {
    const entry = store.get(key);
    if (entry && entry.expiresAt <= Date.now()) {
        store.delete(key);
        return undefined;
    }
    return entry;
}

/** In-memory stand-in for the ioredis client, limited to the commands the bot uses. */
export class FakeRedis extends EventEmitter {
    constructor() {
        super();
        // Methods can be added by the source (`redis["x"] = ...`), but calling a missing one is a test failure.
        return new Proxy(this, {
            get(target, key) {
                if (key in target || typeof key === "symbol" || key === "then")
                    return Reflect.get(target, key);
                throw fault(`fakeRedis: "${key}" is not implemented`);
            },
        });
    }

    async get(key: string) {
        return read(key)?.value ?? null;
    }

    async set(key: string, value: string, mode?: "EX", seconds?: number, condition?: "NX") {
        if (mode && mode !== "EX") throw fault(`fakeRedis: set mode "${mode}" is not implemented`);
        // Redis rejects a zero, negative or fractional expiry.
        if (mode && !(Number.isInteger(seconds) && seconds! > 0)) {
            throw new Error("ERR invalid expire time in 'set' command");
        }
        if (condition && condition !== "NX")
            throw fault(`fakeRedis: set condition "${condition}" is not implemented`);
        if (condition && read(key)) return null;
        redisStore.set(key, value, seconds);
        return "OK";
    }

    async ttl(key: string) {
        const seconds = redisStore.ttl(key);
        if (seconds === undefined) return -2;
        return seconds === Infinity ? -1 : seconds;
    }

    async unlink(...keys: string[]) {
        return keys.filter((key) => store.delete(key)).length;
    }

    scanStream({ match = "*" }: { match?: string; count?: number } = {}) {
        const glob = new Bun.Glob(match);
        return Readable.from([redisStore.keys().filter((key) => glob.match(key))]);
    }

    pipeline() {
        const keys: string[] = [];
        const pipeline = {
            unlink: (key: string) => {
                keys.push(key);
                return pipeline;
            },
            exec: async () => Promise.all(keys.map(async (key) => [null, await this.unlink(key)])),
        };
        return pipeline;
    }
}

import Redis from "ioredis";
import config from "../config";
import { logger } from "../core/logger";

// Database 1, unless the URL names another: ioredis keeps what it is given first.
const client = config.REDIS_URL
    ? new Redis(config.REDIS_URL, { db: 1 })
    : new Redis({ path: config.PRODUCTION ? "/run/redis/redis.sock" : undefined, db: 1 });

/** SCAN and UNLINK: unlike KEYS and DEL, neither blocks Redis. */
async function deleteKeysByPattern(pattern: string): Promise<void> {
    const pipeline = client.pipeline();
    let found = 0;
    for await (const keys of client.scanStream({ match: pattern, count: 100 })) {
        found += keys.length;
        for (const key of keys) pipeline.unlink(key);
    }
    await pipeline.exec();
    logger.info(`Deleted ${found} keys matching pattern: ${pattern}`);
}

const redis = Object.assign(client, { deleteKeysByPattern });

export default redis;

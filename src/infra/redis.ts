import Redis from "ioredis";
import config from "../config";
import { logger } from "../core/logger";

const redis = new Redis({
    path: config.PRODUCTION ? "/run/redis/redis.sock" : undefined,
    db: 1,
}) as Redis & {
    deleteKeysByPattern: (pattern: string) => Promise<void>;
};

redis["deleteKeysByPattern"] = async function deleteKeysByPattern(pattern: string): Promise<void> {
    return new Promise((resolve, reject) => {
        const stream = redis.scanStream({
            match: pattern,
            count: 100, // Fetch keys in batches of 100
        });
        const pipeline = redis.pipeline();
        let keys_found = 0;

        stream.on("data", (keys) => {
            // `keys` is an array of strings representing key names
            if (keys.length) {
                keys_found += keys.length;
                // Use UNLINK for asynchronous deletion to avoid blocking Redis
                for (const key of keys) {
                    pipeline.unlink(key);
                }
            }
        });

        stream.on("end", async () => {
            // Execute the pipeline to delete all the collected keys at once
            try {
                await pipeline.exec();
                logger.info(`Deleted ${keys_found} keys matching pattern: ${pattern}`);
                resolve();
            } catch (err) {
                reject(err);
            }
        });

        stream.on("error", (err) => {
            reject(err);
        });
    });
};

export default redis;

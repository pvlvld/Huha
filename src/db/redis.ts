import Redis from "ioredis";
import {
    getSlowModeRestrictionKey,
    getSlowModeRestrictionKeyBase,
} from "../UI/menus/bot/settings-slow-mode";
import { getChatSettings } from "../helpers/chatSettings";

const redis = new Redis({
    path: process.env.NODE_ENV === "production" ? "/run/redis/redis.sock" : undefined,
    db: 1,
}) as Redis & {
    deleteKeysByPattern: (pattern: string) => Promise<void>;
    slow_isUserRestricted: (chat_id: number, user_id: number) => Promise<boolean>;
    slow_restrictUser: (chat_id: number, user_id: number) => Promise<void>;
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
                console.log(`Deleted ${keys_found} keys matching pattern: ${pattern}`);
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

redis["slow_isUserRestricted"] = async function slow_isUserRestricted(
    chat_id: number,
    user_id: number,
): Promise<boolean> {
    const key = getSlowModeRestrictionKey(chat_id, user_id);
    const ttl = await redis.ttl(key);
    return ttl > 0;
};

redis["slow_restrictUser"] = async function slow_restrictUser(
    chat_id: number,
    user_id: number,
): Promise<void> {
    const key = getSlowModeRestrictionKey(chat_id, user_id);
    const settings = getChatSettings(BigInt(chat_id));
    const slow_mode_minutes = (await settings).slow_mode_minutes as number;
    const expireTime = slow_mode_minutes * 60;
    await redis.set(key, "1", "EX", expireTime);
};

export default redis;

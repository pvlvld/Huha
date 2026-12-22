import type { Api } from "grammy";
import redis from "../../infra/redis";
import { getChatSettings } from "../chat-settings/chatSettings";

export function getSlowModeRestrictionKeyBase(chat_id: number) {
    return `chat:${chat_id}:user_slow_mode:`;
}

export function getSlowModeRestrictionKey(chat_id: number, user_id: number) {
    return `chat:${chat_id}:user_slow_mode:${user_id}`;
}

export async function isUserSlowModeRestricted(chat_id: number, user_id: number): Promise<boolean> {
    const ttl = await redis.ttl(getSlowModeRestrictionKey(chat_id, user_id));
    return ttl > 0;
}

export async function restrictUserInSlowMode(api: Api, chat_id: number, user_id: number) {
    const key = getSlowModeRestrictionKey(chat_id, user_id);
    const { slow_mode_minutes } = await getChatSettings(api, BigInt(chat_id));
    await redis.set(key, "1", "EX", slow_mode_minutes * 60);
}

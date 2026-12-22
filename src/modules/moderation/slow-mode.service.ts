import type { Api } from "grammy";
import type { MyGroupContext } from "../../core/context";
import redis from "../../infra/redis";
import { getChatSettings, getSlowModeRestrictionKey } from "../chat-settings";
import { slowModeText } from "./moderation.texts";
import { isSenderAdmin } from "./permissions";

export async function isUserSlowModeRestricted(chat_id: number, user_id: number): Promise<boolean> {
    const ttl = await redis.ttl(getSlowModeRestrictionKey(chat_id, user_id));
    return ttl > 0;
}

export async function restrictUserInSlowMode(api: Api, chat_id: number, user_id: number) {
    const key = getSlowModeRestrictionKey(chat_id, user_id);
    const { slow_mode_minutes } = await getChatSettings(api, BigInt(chat_id));
    await redis.set(key, "1", "EX", slow_mode_minutes * 60);
}

/** Removes a message sent before the sender's delay is over, and starts the delay otherwise. */
export async function enforceSlowMode(ctx: MyGroupContext): Promise<boolean> {
    const { slow_mode, slow_mode_minutes, slow_mode_notification } = ctx.chat.settings;
    if (!slow_mode || !(slow_mode_minutes > 0)) return false;
    // Joining and editing are not sending a message.
    if (ctx.editedMessage || ctx.msg?.new_chat_members) return false;
    if (await isSenderAdmin(ctx)) return false;

    const chat_id = ctx.chat.id;
    const key = getSlowModeRestrictionKey(chat_id, ctx.from!.id);
    const album = ctx.msg?.media_group_id;
    // Claimed in one step, so messages that arrive together cannot all get through.
    const claimed = await redis.set(key, album ?? "1", "EX", slow_mode_minutes * 60, "NX");
    // The other items of the album that started the delay belong to the same message.
    if (claimed || (album && (await redis.get(key)) === album)) return false;

    ctx.deleteMessage().catch(() => {});
    if (slow_mode_notification) {
        const notice = await ctx.reply(slowModeText(slow_mode_minutes)).catch(() => {});
        setTimeout(() => {
            if (notice) ctx.api.deleteMessage(chat_id, notice.message_id).catch(() => {});
        }, 3500);
    }
    return true;
}

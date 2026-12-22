import CACHE from "../../core/cache";
import { logger } from "../../core/logger";
import { getChatSettings } from "../chat-settings/chatSettings";
import type { MyGroupContext } from "../../core/context";
import redis from "../../infra/redis";
import { getSlowModeRestrictionKey } from "./slowMode";
import { isFromAdmin } from "../../core/permissions";
import moment from "moment";
import Escape from "../../core/escape";

const CAS_API = "https://api.cas.chat/check?user_id=";

type ICASResponseFail = {
    ok: false;
};

type ICASResponseSuccess = {
    ok: true;
    description?: string;
    result: {
        reasons: number[];
        offenses: number;
        messages: string[] | null;
        time_added: string;
    };
};

type ICASResponse = ICASResponseFail | ICASResponseSuccess;

// TODO:
// - Realize profile pic checking

export async function userHandler(ctx: MyGroupContext) {
    const chat = ctx.chat?.id;
    if (!ctx.from || !ctx.chat) return;

    const settings = await getChatSettings(ctx.api, BigInt(ctx.chat.id), true);
    const isAdmin = await isFromAdmin(ctx);
    // Joining and editing are not sending a message.
    const isNewMessage = !ctx.editedMessage && !ctx.msg?.new_chat_members;
    if (settings.slow_mode && settings.slow_mode_minutes > 0 && !isAdmin && isNewMessage) {
        const key = getSlowModeRestrictionKey(ctx.chat.id, ctx.from.id);
        const album = ctx.msg?.media_group_id;
        // Claimed in one step, so messages that arrive together cannot all get through.
        const claimed = await redis.set(
            key,
            album ?? "1",
            "EX",
            settings.slow_mode_minutes * 60,
            "NX",
        );
        // The other items of the album that started the delay belong to the same message.
        if (!claimed && !(album && (await redis.get(key)) === album)) {
            ctx.deleteMessage().catch((e) => {});
            if (settings.slow_mode_notification) {
                const msg = await ctx
                    .reply(
                        `⏳ Будь ласка, зачекайте перед надсиланням наступного повідомлення.\n\nВ чаті діє затримка в ${moment
                            .duration(settings.slow_mode_minutes, "minutes")
                            .humanize()}.`,
                    )
                    .catch((e) => {});
                setTimeout(() => {
                    if (msg) {
                        ctx.api.deleteMessage(chat, msg.message_id).catch((e) => {});
                    }
                }, 3500);
            }
            return true;
        }
    }

    if (settings.cas_check && !isAdmin) {
        const is_cas_restricted = await checkCAS(ctx.from.id);
        if (is_cas_restricted) {
            logger.info(
                `CAS restricted user ${ctx.from.id} (${ctx.from.first_name} ${ctx.from.last_name || ""}) in chat ${
                    ctx.chat.id
                }`,
            );
            const ban = ctx.banChatMember(ctx.from.id).catch((err) => false);
            ctx.deleteMessage().catch((err) => {});
            if (!(await ban)) return true;
            ctx.reply(
                `Користувач <a href="tg://user?id=${ctx.from.id}">${Escape.html(
                    ctx.from.first_name,
                )}</a> був заблокований через систему <a href="${`https://t.me/combot/cas?startapp=${ctx.from.id}`}">CAS</a>.`,
                {
                    parse_mode: "HTML",
                    link_preview_options: {
                        is_disabled: true,
                    },
                    reply_parameters: {
                        message_id: ctx.msg?.message_id || -1,
                        allow_sending_without_reply: true,
                    },
                },
            ).catch((err) => {});
            return true;
        }
    }

    return false;
}

export async function checkCAS(user_id: number) {
    const cached = CACHE.cas.get(user_id);
    if (cached !== undefined) {
        return cached;
    }
    const res = await fetchCAS(user_id);
    // A failed lookup says nothing about the user, so ask again next time.
    if (!res) return false;
    const isRestricted = res.ok && res.result.reasons?.length > 0;
    CACHE.cas.set(user_id, isRestricted);
    return isRestricted;
}

async function fetchCAS(user_id: number): Promise<ICASResponse | undefined> {
    try {
        const res = (await fetch(CAS_API + user_id).then((response) =>
            response.json(),
        )) as ICASResponse;
        return typeof res?.ok === "boolean" ? res : undefined;
    } catch (error) {
        logger.error("CAS fetch error:", error);
    }
}

// async function isRuProfilePic(from: User) {
//   const profile_pic = (
//     await bot.api.getUserProfilePhotos(from.id, { limit: 1 })
//   ).photos[1];

//   return false;
// }

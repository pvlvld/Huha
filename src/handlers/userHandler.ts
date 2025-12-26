import type { Chat, User } from "@grammyjs/types";
import { bot } from "../bot";
import CACHE from "../utils/cache";
import { getChatSettings } from "../helpers/chatSettings";
import { MyContext, MyGroupContext } from "../types/context";
import redis from "../db/redis";
import { isFromAdmin } from "../helpers/isFromAdmin";
import moment from "moment";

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

if (!process.env.RU_USERNAMES || !process.env.RU_NAMES) throw new Error("ruspig PATTERN must be defined");

const RU_USERNAMES = process.env.RU_USERNAMES?.split("|");
const RU_NAMES = process.env.RU_NAMES?.split("|");
const RU_IDS = [
    1000000001, 1000000002, 1000000003, 1000000004, 1000000005, 1000000006, 1000000007, 1000000008, 1000000009,
    1000000010, 1000000011, 1000000013, 1000000014, 1000000015, 1000000016, 1000000017, 1000000018, 1000000019,
    1000000020, 1000000021, 1000000022, 1000000023, 1000000032, 1000000033, 1000000034, 1000000035, 1000000036,
    1000000037, 1000000038, 1000000039, 1000000040, 1000000041, 1000000042, 1000000043, 1000000044, 1000000045,
    1000000046, 1000000047, 1000000048, 1000000049, 1000000050, 1000000051, 1000000052, 1000000053, 1000000054,
    1000000055, 1000000056, 1000000057, 1000000058, 1000000059, 1000000060, 1000000061, 1000000062, 1000000063,
    1000000064, 1000000065, 1000000066, 1000000067, 1000000068, 1000000069, 1000000070, 1000000071, 1000000072,
    1000000073, 1000000074, 1000000075, 1000000076, 1000000077, 1000000078, 1000000079, 1000000080, 1000000081,
    1000000082, 1000000083, 1000000084, 1000000085, 1000000086, 1000000087, 1000000088, 1000000089, 1000000090,
    1000000061, -1001000000512, 1000000091, 1000000093, 1000000094, 1000000095, 1000000096, 1000000097, 1000000098,
    1000000099, 1000000100, 1000000101, 1000000102, 1000000103, 1000000104, 1000000105, 1000000106, 1000000107,
    1000000108, 1000000109, 1000000110, 1000000111, 1000000112, 1000000113, 1000000117, 1000000118, 1000000119,
    1000000120, 1000000121,
];

export async function userHandler(ctx: MyGroupContext) {
    const from = ctx.from?.id;
    const chat = ctx.chat?.id;
    if (!ctx.from || !ctx.chat) return;
    if (isBadBoy(ctx.from)) {
        console.log(`Banned user ${from} (${ctx.from.first_name} ${ctx.from.last_name || ""}) in chat ${ctx.chat.id}`);
        ctx.deleteMessage().catch((err) => {});
        ctx.banChatMember(ctx.from.id).catch((err) => {});
        return true;
    }

    const settings = await getChatSettings(BigInt(ctx.chat.id));
    if (settings.slow_mode && settings.slow_mode_minutes > 0) {
        const isRestricted = await redis.slow_isUserRestricted(Number(ctx.chat.id), Number(ctx.from.id));
        if (isRestricted) {
            ctx.deleteMessage().catch((e) => {});
            if (settings.slow_mode_notification) {
                const msg = await ctx
                    .reply(
                        `⏳ Будь ласка, зачекайте перед надсиланням наступного повідомлення.\n\nВ чаті діє затримка в ${moment
                            .duration(settings.slow_mode_minutes, "minutes")
                            .humanize()}.`
                    )
                    .catch((e) => {});
                setTimeout(() => {
                    if (msg) {
                        ctx.api.deleteMessage(chat, msg.message_id).catch((e) => {});
                    }
                }, 3500);
            }
            return true;
        } else {
            // const isAdmin = false;
            const isAdmin = await isFromAdmin(ctx);
            if (!isAdmin) await redis.slow_restrictUser(Number(ctx.chat.id), Number(ctx.from.id));
        }
    }

    if (settings.cas_check) {
        const is_cas_restricted = await checkCAS(ctx.from.id);
        if (is_cas_restricted) {
            console.log(
                `CAS restricted user ${ctx.from.id} (${ctx.from.first_name} ${ctx.from.last_name || ""}) in chat ${
                    ctx.chat.id
                }`
            );
            const ban = ctx.banChatMember(ctx.from.id).catch((err) => {});
            ctx.deleteMessage().catch((err) => {});
            if (!ban) return true;
            ctx.reply(
                `Користувач <a href="tg://user?id=${ctx.from.id}">${
                    ctx.from.first_name
                }</a> був заблокований через систему <a href="${`https://t.me/combot/cas?startapp=${ctx.from.id}`}">CAS</a>.`,
                {
                    parse_mode: "HTML",
                    link_preview_options: {
                        is_disabled: true,
                    },
                    reply_parameters: {
                        message_id: ctx.msg?.message_id || -1,
                        allow_sending_without_reply: true,
                    },
                }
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
    console.log("CAS response:", res);
    const isRestricted = res.ok && res.result.reasons?.length > 0;
    CACHE.cas.set(user_id, isRestricted);
    return isRestricted;
}

async function fetchCAS(user_id: number): Promise<ICASResponse> {
    let res: ICASResponse = { ok: false };
    try {
        res = (await fetch(CAS_API + user_id).then((response) => response.json())) as ICASResponse;
    } catch (error) {
        console.error("CAS fetch error:", error);
    }
    if (!("ok" in res)) {
        res = { ok: false };
    }

    return res;
}

function isBadBoy(from: User): boolean {
    return (
        isRuID(from.id) ||
        isRuName(`${from.first_name} ${from.last_name || ""}`) ||
        (!!from.username && isRuUsername(from.username))
    );
}

function isRuUsername(username: string): boolean {
    username = username.toLowerCase();
    for (const ru_username of RU_USERNAMES) {
        if (username.indexOf(ru_username) !== -1) return true;
    }
    return false;
}

function isRuName(name: string): boolean {
    name = name.toLowerCase();

    for (const ru_name of RU_NAMES) {
        if (name.indexOf(ru_name) !== -1) return true;
    }
    return false;
}

function isRuID(user_id: number): boolean {
    return !!RU_IDS.find((id) => id === user_id);
}

// async function isRuProfilePic(from: User) {
//   const profile_pic = (
//     await bot.api.getUserProfilePhotos(from.id, { limit: 1 })
//   ).photos[1];

//   return false;
// }

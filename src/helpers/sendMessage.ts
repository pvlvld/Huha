import type { Message } from "@grammyjs/types";
import { reportError } from "../core/errors";
import CACHE from "../core/cache";
import { logger } from "../core/logger";
import reply_moderation_menu from "../UI/menus/bot/reply-moderation";
import type { MyGroupContext } from "../core/context";

export async function sendMessage(
    message_id: number,
    ctx: MyGroupContext,
    text: string,
    selfDestruct: boolean,
    ttl: number,
    moderation_buttons = false,
) {
    const chat_id = ctx.chat.id;
    try {
        if (CACHE.chat.sendMessageLimit.get(BigInt(chat_id))) return;

        // let reply = await bot.api.sendMessage(chat.id, prepareStringForMarkdown(text), {
        let reply: Message.TextMessage;
        if (moderation_buttons) {
            reply = (await ctx.api
                .sendMessage(chat_id, text, {
                    reply_to_message_id: message_id,
                    link_preview_options: { is_disabled: true },
                    parse_mode: "Markdown",
                    reply_markup: reply_moderation_menu,
                })
                .catch((e) => {
                    // A flood error goes on to the outer catch, which pauses the replies
                    if (e.error_code == 429) throw e;
                    logger.error("Cannot send message. Error:", e);
                })) as any;
        } else {
            reply = await ctx.api.sendMessage(chat_id, text, {
                reply_to_message_id: message_id,
                link_preview_options: { is_disabled: true },
                parse_mode: "Markdown",
            });
        }

        if (selfDestruct && reply) {
            setTimeout(() => {
                ctx.api.deleteMessage(chat_id, reply.message_id).catch((error) => {
                    logger.error("Cannot self destruct the message. Error:", error);
                });
                //@ts-expect-error
                reply = null;
            }, ttl * 1000);
        }
        return reply;
    } catch (error: any) {
        reportError(ctx.api, error, ctx.chat, sendMessage.name);
        if (error.error_code == 429) {
            CACHE.chat.sendMessageLimit.set(BigInt(chat_id), 120);
        }
        return;
    }
}

// A warning may arrive after the message it answers is deleted. Spread, as grammY types only the newer
// `reply_parameters`, while the rest of the call uses `reply_to_message_id`.
const EVEN_IF_DELETED = { allow_sending_without_reply: true };

export async function sendReason(
    message_id: number,
    ctx: MyGroupContext,
    text: string,
    selfDestruct: boolean,
    ttl: number,
    moderation_buttons: boolean,
) {
    const chat_id = ctx.chat.id;
    try {
        if (CACHE.chat.sendMessageLimit.get(BigInt(chat_id))) return;

        let reply: Message.TextMessage;
        if (moderation_buttons) {
            reply = (await ctx.api
                .sendMessage(chat_id, text, {
                    reply_to_message_id: message_id,
                    ...EVEN_IF_DELETED,
                    link_preview_options: { is_disabled: true },
                    parse_mode: "HTML",
                    reply_markup: reply_moderation_menu,
                })
                .catch((e) => {
                    // A flood error goes on to the outer catch, which pauses the replies
                    if (e.error_code == 429) throw e;
                    logger.error("Cannot send message. Error:", e);
                })) as any;
        } else {
            reply = await ctx.api.sendMessage(chat_id, text, {
                reply_to_message_id: message_id,
                ...EVEN_IF_DELETED,
                link_preview_options: { is_disabled: true },
                parse_mode: "HTML",
            });
        }

        if (selfDestruct && reply) {
            setTimeout(() => {
                ctx.api.deleteMessage(chat_id, reply.message_id).catch((error) => {
                    logger.error("Cannot self destruct the message. Error:", error);
                });
                //@ts-expect-error
                reply = null;
            }, ttl * 1000);
        }
        return reply;
    } catch (error: any) {
        reportError(ctx.api, error, ctx.chat, sendMessage.name);
        if (error.error_code == 429) {
            CACHE.chat.sendMessageLimit.set(BigInt(chat_id), 120);
        }
        return;
    }
}

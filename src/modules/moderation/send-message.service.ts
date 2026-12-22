import { reportError } from "../../core/errors";
import type { MyGroupContext } from "../../core/context";
import { logger } from "../../core/logger";
import CACHE from "./cache";
import warningButtons from "./warning-buttons.menu";

type ISendOptions = NonNullable<Parameters<MyGroupContext["api"]["sendMessage"]>[2]>;

/** A reply in Markdown, deleted again after `ttl` seconds if `selfDestruct`. */
export function sendMessage(
    message_id: number,
    ctx: MyGroupContext,
    text: string,
    selfDestruct: boolean,
    ttl: number,
) {
    const options: ISendOptions = { reply_to_message_id: message_id, parse_mode: "Markdown" };
    return send(ctx, text, options, selfDestruct, ttl);
}

/** The warning about a removed message, in HTML. */
export function sendWarning(message_id: number, ctx: MyGroupContext, text: string) {
    const { moderation_buttons, reply_remove, reply_ttl } = ctx.chat.settings;
    // A warning may arrive after the message it answers is deleted. A variable, as grammY types only the
    // newer `reply_parameters`, while this call uses `reply_to_message_id`.
    const options = {
        reply_to_message_id: message_id,
        allow_sending_without_reply: true,
        parse_mode: "HTML" as const,
        ...(moderation_buttons && { reply_markup: warningButtons }),
    };
    return send(ctx, text, options, reply_remove, reply_ttl);
}

async function send(
    ctx: MyGroupContext,
    text: string,
    options: ISendOptions,
    selfDestruct: boolean,
    ttl: number,
) {
    const chat_id = ctx.chat.id;
    try {
        if (CACHE.chat.sendMessageLimit.get(chat_id)) return;

        const sending = ctx.api.sendMessage(chat_id, text, {
            link_preview_options: { is_disabled: true },
            ...options,
        });
        // With buttons a refusal is only logged. A flood error goes on to the outer catch, which pauses the replies.
        const reply = await (options.reply_markup
            ? sending.catch((e) => {
                  if (e.error_code == 429) throw e;
                  logger.error("Cannot send message. Error:", e);
              })
            : sending);

        if (selfDestruct && reply) {
            const { message_id } = reply;
            setTimeout(() => {
                ctx.api.deleteMessage(chat_id, message_id).catch((error) => {
                    logger.error("Cannot self destruct the message. Error:", error);
                });
            }, ttl * 1000);
        }
        return reply;
    } catch (e) {
        const error = e as Error & { error_code?: number };
        reportError(ctx.api, error, ctx.chat, sendMessage.name);
        if (error.error_code == 429) {
            CACHE.chat.sendMessageLimit.set(chat_id, 120);
        }
        return;
    }
}

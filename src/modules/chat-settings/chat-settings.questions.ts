/**
 * The conversations that wait for an admin to type the value of a setting. A menu asks the question and enters one.
 */
import { createConversation } from "@grammyjs/conversations";
import { type Api, GrammyError } from "grammy";
import moment from "moment";
import type { MyContext, MyConversation } from "../../core/context";
import { logger } from "../../core/logger";
import {
    getChatSettings,
    liftSlowModeRestrictions,
    updateChatSettingsParam,
} from "./chat-settings.service";
import { answered } from "./chat-settings.texts";
import { insertMessageTemplate } from "./insertMessageTemplates";
import numberRangeLimiter from "./numberRangeLimiter";
import { refuseSettings } from "./settingsAccess";

export type QuestionId =
    | "askAndSetUserInputReply"
    | "askAndSetUserInputTtl"
    | "askAndSetUserInputThreshold"
    | "askAndSetUserInputMediaRestrictionTime"
    | "askAndSetUserInputRuRestrictionTime"
    | "askAndSetChatSlowMode";

interface IAnswer<T> {
    value: T;
    chat_id: bigint;
    admin_id: bigint;
    /** The update that entered the conversation, not the one with the answer. */
    ctx: MyContext;
}

/**
 * Waits for the reply to the bot's question, which names the chat, and removes both messages. An answer that
 * `parse` rejects is dropped, and so is one from somebody who may no longer change the settings.
 */
function question<T>(
    id: QuestionId,
    parse: (text: string | undefined) => T | undefined,
    apply: (answer: IAnswer<T>) => Promise<unknown>,
) {
    return createConversation(async (conversation: MyConversation, ctx: MyContext) => {
        if (ctx.chat?.type !== "private") return;

        const answer = await conversation.wait();
        const asked = answer.msg?.reply_to_message;
        const chatIdMatch = asked?.text?.match(/-\d+$/);
        if (!asked || !chatIdMatch) return;

        answer.deleteMessage().catch(() => {});
        ctx.api.deleteMessage(ctx.chat.id, asked.message_id).catch(() => {});

        const value = parse(answer.msg?.text);
        if (value === undefined) return;

        const chat_id = BigInt(chatIdMatch[0]);
        if (await refuseSettings(ctx, chat_id)) return;

        await apply({ value, chat_id, admin_id: BigInt(ctx.chat.id), ctx });
    }, id);
}

/** Reads a whole number and brings it into the allowed values. */
const numberAs = (allow: (number: number) => number) => (text: string | undefined) => {
    const number = parseInt(text || "", 10);
    return Number.isNaN(number) ? undefined : allow(number);
};

// Telegram restricts forever when the term is under 30 seconds or over 366 days, which is stored as 0.
// https://core.telegram.org/bots/api#restrictchatmember
const restrictionTime = numberAs((seconds) => (seconds > 29 && seconds <= 31622400 ? seconds : 0));

const WEEK_IN_MINUTES = 7 * 24 * 60;

/** `api` is the bot's own, not `ctx.api`: the plugin would record and replay the calls of the latter. */
export function createQuestions(api: Api) {
    const punishmentTime = (id: QuestionId, key: "ru_restrict_time" | "media_restrict_time") =>
        question(id, restrictionTime, async ({ value, chat_id, admin_id, ctx }) => {
            await updateChatSettingsParam(api, chat_id, { [key]: value }, admin_id);
            ctx.reply(answered.punishmentTime(value), { parse_mode: "Markdown" }).catch((e) =>
                logger.error(e),
            );
        });

    return [
        question(
            "askAndSetUserInputReply",
            (text) => text || undefined,
            async ({ value: reply, chat_id, admin_id, ctx }) => {
                const settings = await getChatSettings(api, chat_id);

                if (reply.length > settings.reply_max_length) {
                    ctx.reply(answered.replyTooLong(reply.length, settings.reply_max_length)).catch(
                        (e) => logger.error(e),
                    );
                    return;
                }

                const limitReached = answered.replyLimit(settings.reply_max_amount);
                if (settings.reply_msg.length >= settings.reply_max_amount) {
                    ctx.reply(limitReached).catch((e) => logger.error(e));
                    return;
                }

                // The confirmation shows the text as a warning would, so Telegram itself checks its HTML before
                // it is saved.
                let preview;
                try {
                    preview = await ctx.reply(
                        answered.replyAdded(insertMessageTemplate(reply, ctx)),
                        { parse_mode: "HTML" },
                    );
                } catch (e) {
                    if (
                        e instanceof GrammyError &&
                        e.description.includes("can't parse entities")
                    ) {
                        await ctx.reply(answered.replyBadHtml(e.description)).catch(() => {});
                        return;
                    }
                    logger.error(e);
                }

                const added = await updateChatSettingsParam(
                    api,
                    chat_id,
                    ({ reply_msg, reply_max_amount }) =>
                        reply_msg.length < reply_max_amount
                            ? { reply_msg: [...reply_msg, reply] }
                            : undefined,
                    admin_id,
                );

                if (!added) {
                    // Another admin filled the list in the meantime.
                    if (preview) {
                        await ctx.api
                            .deleteMessage(preview.chat.id, preview.message_id)
                            .catch(() => {});
                    }
                    ctx.reply(limitReached).catch((e) => logger.error(e));
                }
            },
        ),
        question(
            "askAndSetUserInputTtl",
            numberAs((seconds) => numberRangeLimiter(seconds, 5, 1800)),
            async ({ value, chat_id, admin_id, ctx }) => {
                await updateChatSettingsParam(api, chat_id, { reply_ttl: value }, admin_id);
                ctx.reply(answered.ttl(value), { parse_mode: "MarkdownV2" }).catch(() => {});
            },
        ),
        question(
            "askAndSetUserInputThreshold",
            numberAs((percent) => numberRangeLimiter(percent, 1, 100)),
            async ({ value, chat_id, admin_id, ctx }) => {
                await updateChatSettingsParam(api, chat_id, { ru_threshold: value }, admin_id);
                ctx.reply(answered.threshold(value), { parse_mode: "MarkdownV2" }).catch(() => {});
            },
        ),
        punishmentTime("askAndSetUserInputMediaRestrictionTime", "media_restrict_time"),
        punishmentTime("askAndSetUserInputRuRestrictionTime", "ru_restrict_time"),
        question(
            "askAndSetChatSlowMode",
            numberAs((minutes) => numberRangeLimiter(minutes, 0, WEEK_IN_MINUTES)),
            async ({ value, chat_id, admin_id, ctx }) => {
                await updateChatSettingsParam(api, chat_id, { slow_mode_minutes: value }, admin_id);
                moment.locale("uk");
                const text = value
                    ? answered.slowMode(moment.duration(value, "minutes").humanize())
                    : answered.slowModeOff;
                ctx.reply(text, { parse_mode: "Markdown" }).catch((e) => logger.error(e));
                liftSlowModeRestrictions(chat_id).catch((e) => logger.error(e));
            },
        ),
    ];
}

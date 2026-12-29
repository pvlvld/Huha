/**
 * The conversations that wait for an admin to type the value of a setting. A menu asks the question and enters one.
 */
import { createConversation } from "@grammyjs/conversations";
import { type Api, GrammyError } from "grammy";
import type { MyContext, MyConversation } from "../../core/context";
import { logger } from "../../core/logger";
import {
    getChatSettings,
    liftSlowModeRestrictions,
    updateChatSettingsParam,
} from "./chat-settings.service";
import { answered } from "./chat-settings.texts";
import type { ChatSettings } from "./chat-settings.types";
import { insertMessageTemplate } from "./message-template.service";
import { allowed } from "./menu/change";
import { type ScreenId, span } from "./menu/screens";
import { asRichMessage, renderChatScreen } from "./menu/view";
import { refuseSettings } from "./settings-access.service";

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

/** `api` is the bot's own, not `ctx.api`: the plugin would record and replay the calls of the latter. */
export function createQuestions(api: Api) {
    /** Shows where the value went, so that nobody has to look for the menu again. */
    const showScreen = async (
        { ctx, chat_id }: IAnswer<unknown>,
        screen: ScreenId,
        saved?: string,
    ) => {
        const { me } = ctx;
        const admin_id = ctx.chat!.id;
        const html = await renderChatScreen(
            { api, me, admin_id, chat_id: Number(chat_id), inPrivate: true },
            screen,
        );
        await ctx.replyWithRichMessage(
            asRichMessage((saved ? `<p>${answered.saved(saved)}</p>` : "") + html),
        );
    };

    const numberQuestion = <K extends keyof typeof allowed>(
        id: QuestionId,
        key: K,
        screen: ScreenId,
        show: (value: number) => string,
        /** What the typed value makes no sense without. */
        together: (value: number) => Partial<ChatSettings> = () => ({}),
    ) =>
        question(id, numberAs(allowed[key]), async (answer) => {
            const { value, chat_id, admin_id } = answer;
            await updateChatSettingsParam(
                api,
                chat_id,
                { [key]: value, ...together(value) },
                admin_id,
            );
            if (key === "slow_mode_minutes")
                liftSlowModeRestrictions(chat_id).catch((e) => logger.error(e));
            await showScreen(answer, screen, show(value)).catch((e) => logger.error(e));
        });

    return [
        question(
            "askAndSetUserInputReply",
            (text) => text || undefined,
            async (answer) => {
                const { value: reply, chat_id, admin_id, ctx } = answer;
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
                    return;
                }
                await showScreen(answer, "texts").catch((e) => logger.error(e));
            },
        ),
        numberQuestion("askAndSetUserInputTtl", "reply_ttl", "warn", span, () => ({
            reply_remove: true,
        })),
        numberQuestion(
            "askAndSetUserInputThreshold",
            "ru_threshold",
            "ru",
            (percent) => `${percent}%`,
            () => ({ ru_threshold_type: "percent" }),
        ),
        numberQuestion(
            "askAndSetUserInputMediaRestrictionTime",
            "media_restrict_time",
            "spam",
            span,
        ),
        numberQuestion("askAndSetUserInputRuRestrictionTime", "ru_restrict_time", "ru", span),
        numberQuestion(
            "askAndSetChatSlowMode",
            "slow_mode_minutes",
            "slow",
            (minutes) => (minutes ? span(minutes * 60) : answered.slowModeOff),
            (minutes) => ({ slow_mode: minutes > 0 }),
        ),
    ];
}

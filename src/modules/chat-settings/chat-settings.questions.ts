/**
 * The conversations that wait for an admin to type the value of a setting. A menu asks the question and enters one.
 */
import { createConversation } from "@grammyjs/conversations";
import { type Api, GrammyError, InlineKeyboard } from "grammy";
import type { MyContext, MyConversation } from "../../core/context";
import { logger } from "../../core/logger";
import {
    getChatSettings,
    liftSlowModeRestrictions,
    updateChatSettingsParam,
} from "./chat-settings.service";
import { answered, toast } from "./chat-settings.texts";
import type { ChatSettings } from "./chat-settings.types";
import { insertMessageTemplate } from "./message-template.service";
import { allowed } from "./menu/change";
import type { InputId } from "./menu/inputs";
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
 * Waits for the reply to the question the bot has asked about the chat, and removes both messages once the value is
 * saved. Otherwise the admin is told why it is not, and keeps what they typed.
 */
function question<T>(
    id: QuestionId,
    parse: (text: string | undefined) => T | undefined,
    invalid: string,
    /** Resolves to the reason when the value cannot be saved. */
    apply: (answer: IAnswer<T>) => Promise<string | void>,
) {
    return createConversation(
        async (
            conversation: MyConversation,
            ctx: MyContext,
            chat: number,
            question_id: number,
            input: InputId,
        ) => {
            if (ctx.chat?.type !== "private") return;

            // An edited message or the like is not an answer, and the question stays open.
            const answer = await conversation.waitFor("message", { next: true });
            const asked = answer.message.reply_to_message;
            if (!asked) return;

            const refuse = (reason: string) =>
                ctx
                    .reply(reason, {
                        reply_markup: new InlineKeyboard().text(
                            answered.askAgain,
                            `st:${chat}/act:type:${input}`,
                        ),
                    })
                    .catch((e) => logger.error(e));

            if (asked.message_id !== question_id) {
                // Without this the value would go to the setting asked about last.
                if (asked.from?.id === ctx.me.id && /id: -\d+$/.test(asked.text ?? ""))
                    await refuse(answered.oldQuestion);
                return;
            }

            ctx.api.deleteMessage(ctx.chat.id, question_id).catch(() => {});
            const chat_id = BigInt(chat);
            if (await refuseSettings(ctx, chat_id)) return;

            const value = parse(answer.message.text);
            if (value === undefined) {
                await refuse(invalid);
                return;
            }

            const problem = await apply({
                value,
                chat_id,
                admin_id: BigInt(ctx.chat.id),
                ctx,
            }).catch((e) => {
                logger.error(e);
                return toast.notSaved;
            });
            if (problem) await refuse(problem);
            else answer.deleteMessage().catch(() => {});
        },
        id,
    );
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
        question(id, numberAs(allowed[key]), answered.notNumber, async (answer) => {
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
            answered.notText,
            async (answer) => {
                const { value: reply, chat_id, admin_id, ctx } = answer;
                const settings = await getChatSettings(api, chat_id);

                if (reply.length > settings.reply_max_length) {
                    return answered.replyTooLong(reply.length, settings.reply_max_length);
                }

                const limitReached = answered.replyLimit(settings.reply_max_amount);
                if (settings.reply_msg.length >= settings.reply_max_amount) {
                    return limitReached;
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
                        return answered.replyBadHtml(e.description);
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
                    return limitReached;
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

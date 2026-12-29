/** The values an admin types. All of them are typed in the private chat, where a group's button leads. */
import type { QuestionId } from "../chat-settings.questions";
import { question } from "../chat-settings.texts";
import type { ChatSettings } from "../chat-settings.types";

interface IInput {
    conversation: QuestionId;
    ask: (chat_id: number, settings: ChatSettings) => string;
}

const punishmentTime = (conversation: QuestionId): IInput => ({
    conversation,
    ask: question.punishmentTime,
});

/** The names are in links and buttons already sent: do not change them. */
export const INPUTS = {
    text: {
        conversation: "askAndSetUserInputReply",
        ask: (chat_id, { reply_max_length, reply_max_amount }) =>
            question.reply(reply_max_length, reply_max_amount, chat_id),
    },
    ttl: { conversation: "askAndSetUserInputTtl", ask: question.ttl },
    threshold: { conversation: "askAndSetUserInputThreshold", ask: question.threshold },
    rutime: punishmentTime("askAndSetUserInputRuRestrictionTime"),
    mediatime: punishmentTime("askAndSetUserInputMediaRestrictionTime"),
    slow: { conversation: "askAndSetChatSlowMode", ask: question.slowMode },
} satisfies Record<string, IInput>;

export type InputId = keyof typeof INPUTS;

export const isInputId = (text: string): text is InputId => Object.hasOwn(INPUTS, text);

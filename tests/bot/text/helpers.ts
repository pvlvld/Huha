import type { Message, User } from "@grammyjs/types";
import type { ChatSettings } from "../../../src/modules/chat-settings/chat-settings.types";
import {
    createGroup,
    createUser,
    sendMessage,
    telegram,
    type IGroup,
    type IMessageInput,
} from "../../support/bot";
import type { IPayload } from "../../support/telegram";

/** A word from the Russian dictionary without letters that only Russian has, so only the dictionary finds it. */
export const RUSSIAN = "сегодня";
export const UKRAINIAN = "Добрий вечір, як справи?";

/** A group with an owner, and no CAS lookups unless a test asks for them. */
export function chatWith(
    settings: Partial<ChatSettings> = {},
    options: Parameters<typeof createGroup>[0] = {},
): Promise<IGroup> {
    return createGroup({
        owner: createUser(),
        ...options,
        settings: { cas_check: false, ...settings },
    });
}

/** The message is gone from the chat. */
export const isDeleted = (message: Message): boolean =>
    telegram.message(message.chat.id, message.message_id) === undefined;

/** What the bot sent to one chat. Reports to the bot owner go to a different chat. */
export const sentTo = (chat: { id: number }): IPayload[] =>
    telegram.payloads("sendMessage").filter((payload) => payload.chat_id === chat.id);

export interface IPosted {
    group: IGroup;
    user: User;
    message: Message;
}

/** An ordinary member posts one message in a new chat with the given settings. */
export async function post(
    content: string | Omit<IMessageInput, "chat" | "from">,
    settings: Partial<ChatSettings> = {},
    user = createUser(),
): Promise<IPosted> {
    const group = await chatWith(settings);
    const fields = typeof content === "string" ? { text: content } : content;
    const message = await sendMessage({ chat: group, from: user, ...fields });
    return { group, user, message };
}

/** The words the bot names as the reason for removing a message. Empty when the message stays. */
export async function caughtWords(
    text: string,
    settings: Partial<ChatSettings> = {},
): Promise<string[]> {
    const { group, message } = await post(text, {
        reply_msg: ["%REASON%"],
        moderation_buttons: false,
        ...settings,
    });
    const replies = sentTo(group);
    if (isDeleted(message) !== (replies.length === 1)) {
        throw new Error(
            `Expected a removal with one reply or neither, got ${replies.length} replies to "${text}"`,
        );
    }
    return replies.length ? replies[0].text.split("\n\n")[0].split(", ") : [];
}

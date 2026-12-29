import type { Message, User } from "@grammyjs/types";
import {
    clickButton,
    type createGroup,
    type IGroup,
    privateChat,
    sendMessage,
    telegram,
} from "../../support/bot";
import { ownerInMenu } from "../menus/menuHelpers";

type IGroupOptions = NonNullable<Parameters<typeof createGroup>[0]>;

interface IQuestion {
    owner: User;
    group: IGroup;
    menu: Message;
    question: Message;
}

/** Walks to a submenu as the chat owner and presses the button that makes the bot ask for a value. */
export async function askedFor(
    path: string[],
    button: string,
    settings: NonNullable<IGroupOptions["settings"]>,
    options?: Omit<IGroupOptions, "settings" | "title" | "owner">,
): Promise<IQuestion> {
    const { owner, group, menu } = await ownerInMenu(path, settings, options);
    await clickButton(menu, button, owner);
    const question = telegram.lastBotMessage(owner.id);
    return { owner, group, menu, question };
}

/** Answers the question of the bot with a reply, as Telegram does when it forces a reply. */
export function reply(from: User, question: Message, content: Partial<Message>): Promise<Message> {
    return sendMessage({
        chat: privateChat(from),
        from,
        ...content,
        reply_to_message: structuredClone(question) as never,
    } as Parameters<typeof sendMessage>[0]);
}

/** Texts the bot sent to the user since the last `telegram.clearCalls()`. */
export const sentTexts = (): string[] => telegram.payloads("sendMessage").map((sent) => sent.text);

/** The refusal the bot sent last: its text, and the message to press the button of. */
export function lastRefusal(user: User): { text: string | undefined; message: Message } {
    const message = telegram.lastBotMessage(user.id);
    return { text: message.text, message };
}

export const ASK_AGAIN = "Ввести ще раз";

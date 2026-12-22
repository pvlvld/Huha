import type { Message, User } from "@grammyjs/types";
import type { ChatSettings } from "../../src/modules/chat-settings/chat-settings.types";
import { createGroup, createUser, sendMessage, telegram, type IGroup } from "../support/bot";
import type { IPayload } from "../support/telegram";

/** Two words from the dictionary, one of them with a letter that only Russian has. */
export const RUSSIAN_TEXT = "это хорошо";
/** A pack from data/blocked_sticker_sets.txt. */
export const BANNED_STICKER = {
    file_id: "sticker",
    file_unique_id: "sticker",
    type: "regular",
    width: 512,
    height: 512,
    is_animated: false,
    is_video: false,
    set_name: "wagnergroup",
} as const;

/** `createGroup` without the CAS lookup, which has nothing to do with these tests. */
export function createChat(options: Parameters<typeof createGroup>[0] = {}): Promise<IGroup> {
    return createGroup({ ...options, settings: { cas_check: false, ...options.settings } });
}

/** An ordinary member writes in Russian. */
export function writeRussian(
    chat: IGroup,
    from: User = createUser(),
    extra: Partial<Message> = {},
): Promise<Message> {
    return sendMessage({ chat, from, text: RUSSIAN_TEXT, ...extra } as Parameters<
        typeof sendMessage
    >[0]);
}

export async function russianWarning(
    settings: Partial<ChatSettings>,
    from: User = createUser(),
): Promise<string> {
    const chat = await createChat({ settings });
    await writeRussian(chat, from);
    return sentTo(chat)[0].text;
}

/** Messages the bot sent to one chat. Its reports to the owner go through the same method. */
export function sentTo(chat: { id: number }): IPayload[] {
    return telegram.payloads("sendMessage").filter((payload) => payload.chat_id === chat.id);
}

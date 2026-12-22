import type { Api } from "grammy";
import type { GroupInput } from "./chats.types";

export interface IChatSettingsHooks {
    /** The chat as it is stored, settings included. */
    describeChat(api: Api, chat_id: bigint): Promise<GroupInput>;
    forgetChat(chat_id: number | bigint): void;
}

/** What chats needs from the chat settings, which are built on top of it. They connect themselves when loaded. */
export const chatSettings = {} as IChatSettingsHooks;

export function connectChatSettings(hooks: IChatSettingsHooks) {
    Object.assign(chatSettings, hooks);
}

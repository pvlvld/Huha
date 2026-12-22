import type { Api } from "grammy";
import type { IGroupInput } from "./chats.types";

export interface IChatSettingsHooks {
    /** The chat as it is stored, settings included. */
    describeChat(api: Api, chat_id: bigint): Promise<IGroupInput>;
    forgetChat(chat_id: number | bigint): void;
}

/** What chats needs from the chat settings, which are built on top of it. app.ts connects them. */
export const chatSettings = {} as IChatSettingsHooks;

export function connectChatSettings(hooks: IChatSettingsHooks) {
    Object.assign(chatSettings, hooks);
}

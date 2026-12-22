import type { DEFAULT_CHAT_SETTINGS } from "./chat-settings.defaults";

type Defaults = typeof DEFAULT_CHAT_SETTINGS;

// Resolved settings are shared by everybody who reads them, and frozen.
export type ChatSettings = Readonly<Omit<Defaults, "reply_msg">> & {
    readonly reply_msg: readonly string[];
};

export type BooleanSettingKey = {
    [K in keyof Defaults]: Defaults[K] extends boolean ? K : never;
}[keyof Defaults];

declare module "../../core/context" {
    // Gives `ctx.chat.settings` every setting.
    // Declaration merging works only with an interface, empty as it is.
    // eslint-disable-next-line @typescript-eslint/no-empty-object-type
    interface IChatSettings extends ChatSettings {}
}

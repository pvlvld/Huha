import type {
    ExcludeNonBooleanProperties,
    ExcludeNonNumberProperties,
    PossiblyValues,
    Writeable,
} from "../../core/util.types";
import { DEFAULT_CHAT_SETTINGS } from "./defaultChatSettings";

type ChatSettings_RW = Writeable<typeof DEFAULT_CHAT_SETTINGS> & {
    ru_threshold_type: "number" | "percent";
    ru_restrict_type: restrict_types;
    media_restrict_type: restrict_types;
};
// Resolved settings are shared by everybody who reads them, and frozen.
type ChatSettings_RO = Readonly<Omit<ChatSettings_RW, "reply_msg">> & {
    readonly reply_msg: readonly string[];
};

export type restrict_types = "off" | "mute" | "ban";
export type ChatSettings = ChatSettings_RO;
export type ChatSettingsUnknownValue = Record<keyof ChatSettings, unknown>;
export type ChatSettingsKeys = keyof ChatSettings;
export type ChatSettingsValues = PossiblyValues<ChatSettings>;
export type ChatSettingsOnlyBooleanKeys = keyof ExcludeNonBooleanProperties<ChatSettings>;
export type ChatSettingsOnlyNumberKeys = keyof ExcludeNonNumberProperties<ChatSettings>;

declare module "../../core/context" {
    // Gives `ctx.chat.settings` every setting.
    interface IChatSettings extends ChatSettings {}
}

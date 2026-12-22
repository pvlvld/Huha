import type {
    ExcludeNonBooleanProperties,
    ExcludeNonNumberProperties,
    PossiblyValues,
    Writeable,
} from "./utils";
import { DEFAULT_CHAT_SETTINGS } from "../consts/defaultChatSettings";

type ChatSettings_RW = Writeable<typeof DEFAULT_CHAT_SETTINGS> & {
    ru_threshold_type: "number" | "percent";
    ru_restrict_type: restrict_types;
    media_restrict_type: restrict_types;
};

export type restrict_types = "off" | "mute" | "ban";
export type ChatSettings = ChatSettings_RW;
export type ChatSettingsUnknownValue = Record<keyof ChatSettings, unknown>;
export type ChatSettingsKeys = keyof ChatSettings;
export type ChatSettingsValues = PossiblyValues<ChatSettings>;
export type ChatSettingsOnlyBooleanKeys = keyof ExcludeNonBooleanProperties<ChatSettings>;
export type ChatSettingsOnlyNumberKeys = keyof ExcludeNonNumberProperties<ChatSettings>;

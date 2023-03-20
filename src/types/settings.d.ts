import { DEFAULT_CHAT_SETTINGS } from '../consts/defaultChatSettings';
import { ExcludeNonBooleanProperties, PossiblyValues } from './utils';

export type ChatSettings = typeof DEFAULT_CHAT_SETTINGS;
export type ChatSettingsUnknownValue = Record<keyof ChatSettings, unknown>;
export type ChatSettingsKeys = keyof ChatSettings;
export type ChatSettingsValues = PossiblyValues<ChatSettings>;
export type ChatSettingsOnlyBooleanKeys =
  keyof ExcludeNonBooleanProperties<ChatSettings>;

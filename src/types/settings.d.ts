import type {
  ExcludeNonBooleanProperties,
  PossiblyValues,
  Writeable,
} from './utils';
import { DEFAULT_CHAT_SETTINGS } from '../consts/defaultChatSettings';

export type ChatSettings = Writeable<typeof DEFAULT_CHAT_SETTINGS>;
export type ChatSettingsUnknownValue = Record<keyof ChatSettings, unknown>;
export type ChatSettingsKeys = keyof ChatSettings;
export type ChatSettingsValues = PossiblyValues<ChatSettings>;
export type ChatSettingsOnlyBooleanKeys =
  keyof ExcludeNonBooleanProperties<ChatSettings>;

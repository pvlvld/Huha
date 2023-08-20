import type {
  ExcludeNonBooleanProperties,
  PossiblyValues,
  Writeable,
} from './utils';
import { DEFAULT_CHAT_SETTINGS } from '../consts/defaultChatSettings';

type ChatSettings_RW = Writeable<typeof DEFAULT_CHAT_SETTINGS> & {
  ru_threshold_type: 'number' | 'percent';
  media_restrict_type: 'off' | 'mute' | 'ban';
};

export type ChatSettings = ChatSettings_RW;
export type ChatSettingsUnknownValue = Record<keyof ChatSettings, unknown>;
export type ChatSettingsKeys = keyof ChatSettings;
export type ChatSettingsValues = PossiblyValues<ChatSettings>;
export type ChatSettingsOnlyBooleanKeys =
  keyof ExcludeNonBooleanProperties<ChatSettings>;

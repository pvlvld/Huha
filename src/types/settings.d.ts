import type {
  ExcludeNonBooleanProperties,
  PossiblyValues,
  Writeable,
} from './utils';
import { DEFAULT_CHAT_SETTINGS } from '../consts/defaultChatSettings';

type ChatSettingsRW = Writeable<typeof DEFAULT_CHAT_SETTINGS>;

export type ChatSettings = ChatSettingsRW;
export type ChatSettingsUnknownValue = Record<keyof ChatSettings, unknown>;
export type ChatSettingsKeys = keyof ChatSettings;
export type ChatSettingsValues = PossiblyValues<ChatSettings>;
export type ChatSettingsOnlyBooleanKeys =
  keyof ExcludeNonBooleanProperties<ChatSettings>;

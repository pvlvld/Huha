import { DEFAULT_CHAT_SETTINGS } from '../consts/defaultChatSettings';
import { updateChatSettingsParam } from './chatSettings';
import * as Settings from '../types/settings';

function resetChatSettings(admin_id: bigint, chat_id: bigint) {
  updateChatSettingsParam(
    chat_id,
    DEFAULT_CHAT_SETTINGS as Partial<Settings.ChatSettings>
  );
}

export default resetChatSettings;

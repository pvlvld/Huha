import { DEFAULT_CHAT_SETTINGS } from "../consts/defaultChatSettings";
import { getChatSettings, updateChatSettingsParam } from "./chatSettings";
import * as Settings from "../types/settings";

async function resetChatSettings(admin_id: bigint, chat_id: bigint) {
  if (
    JSON.stringify(await getChatSettings(chat_id)) ===
    JSON.stringify(DEFAULT_CHAT_SETTINGS)
  ) {
    return;
  }

  updateChatSettingsParam(
    chat_id,
    DEFAULT_CHAT_SETTINGS as Partial<Settings.ChatSettings>,
  );
}

export default resetChatSettings;

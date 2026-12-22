import { DEFAULT_CHAT_SETTINGS } from "../consts/defaultChatSettings";
import { getChatSettings, updateChatSettingsParam } from "./chatSettings";
import * as Settings from "../types/settings";
import type { Api } from "grammy";

async function resetChatSettings(api: Api, chat_id: bigint) {
    if (
        JSON.stringify(await getChatSettings(api, chat_id)) ===
        JSON.stringify(DEFAULT_CHAT_SETTINGS)
    ) {
        return;
    }

    updateChatSettingsParam(api, chat_id, DEFAULT_CHAT_SETTINGS as Partial<Settings.ChatSettings>);
}

export default resetChatSettings;

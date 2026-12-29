import type { Api } from "grammy";
import { logger } from "../../core/logger";
import { dbGroup, type IGroupInputWithoutSettings, getChatAdmins } from "../chats";
import { DEFAULT_CHAT_SETTINGS } from "./chat-settings.defaults";
import type { ChatSettings } from "./chat-settings.types";

/** Keeps the known settings of the right type, so that one bad key does not cost the chat all the others. */
export function parseSettings(json_string: string | null): Partial<ChatSettings> {
    const settings: Record<string, unknown> = {};
    try {
        for (const [key, value] of Object.entries(JSON.parse(json_string ?? "{}") ?? {})) {
            if (!Object.hasOwn(DEFAULT_CHAT_SETTINGS, key)) continue;

            const expected = DEFAULT_CHAT_SETTINGS[key as keyof ChatSettings];
            if (
                typeof value === typeof expected &&
                Array.isArray(value) === Array.isArray(expected)
            ) {
                settings[key] = value;
            }
        }
    } catch (e) {
        logger.error(e);
    }
    return settings;
}

/** What gets stored: the settings that differ from the defaults, and every list. */
export function withoutDefaults(settings: Partial<ChatSettings>): Partial<ChatSettings> {
    return Object.fromEntries(
        Object.entries(settings).filter(([key, value]) => {
            const standard = DEFAULT_CHAT_SETTINGS[key as keyof ChatSettings];
            return value !== standard || (Array.isArray(value) && Array.isArray(standard));
        }),
    );
}

/** Writes the settings of a chat, adding the chat and its admins if it is not stored yet. Throws if it fails. */
export async function saveGroup(
    api: Api,
    chat: IGroupInputWithoutSettings,
    settings: Partial<ChatSettings>,
) {
    // If the lookup fails, upsert: that writes the same settings whether or not the row exists.
    const existingGroup = await dbGroup.get(chat.id).catch((e) => logger.error(e));
    const json = JSON.stringify(settings);

    const saved = existingGroup
        ? await dbGroup.update({
              id: chat.id,
              name: chat.name,
              username: chat.username,
              settings: json,
          })
        : await dbGroup.upsertGroupWithAdminsMany(
              { ...chat, settings: json },
              (await getChatAdmins(api, chat.id)).values(),
          );
    // The queries log what went wrong and give nothing.
    if (!saved) throw new Error(`The settings of chat ${chat.id} are not saved`);
}

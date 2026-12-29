import type { Api, Context } from "grammy";
import { logger } from "../../../core/logger";
import { getBotPermissions } from "../../chats";
import { getChatSettings } from "../chat-settings.service";
import { type BotRight, RIGHT_NAMES } from "../chat-settings.texts";
import { getAdminGroups } from "../settings-access.service";
import { chatScreen, type IChatView, type ScreenId } from "./screens";

const RIGHTS = Object.keys(RIGHT_NAMES) as BotRight[];

/** What the bot lacks in the chat. All of it when Telegram does not tell. */
export async function missingRights(api: Api, me: Context["me"], chat_id: number, fresh = false) {
    const rights = await getBotPermissions(api, me.id, chat_id, fresh).catch((e) => {
        logger.error(e);
        return undefined;
    });
    return RIGHTS.filter((right) => !rights?.[right]);
}

interface IScreenRequest {
    api: Api;
    me: Context["me"];
    admin_id: number;
    chat_id: number;
    inPrivate: boolean;
}

/** The HTML of a screen with the settings the chat has now. Whoever calls it has checked the admin. */
export async function renderChatScreen(
    { api, me, admin_id, chat_id, inPrivate }: IScreenRequest,
    screen: ScreenId,
    arg?: string,
): Promise<string> {
    const [settings, missing, groups] = await Promise.all([
        getChatSettings(api, BigInt(chat_id)),
        missingRights(api, me, chat_id),
        getAdminGroups(BigInt(admin_id)),
    ]);
    const { [chat_id]: title = String(chat_id), ...others } = groups;
    const view: IChatView = {
        chat_id,
        title,
        settings,
        missing,
        others,
        inPrivate,
        bot_username: me.username!,
    };
    return chatScreen(view, screen, arg);
}

/** Mentions, links and the like come from the HTML only, not from a chat's title. */
export const asRichMessage = (html: string) => ({ html, skip_entity_detection: true });

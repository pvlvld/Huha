import type { ChatPermissions } from "@grammyjs/types";
import type { MyGroupContext } from "../../core/context";
import { logger } from "../../core/logger";
import { isSenderAdmin } from "./permissions";

const MUTED: ChatPermissions = {
    can_send_messages: false,
    can_send_audios: false,
    can_send_documents: false,
    can_send_other_messages: false,
    can_send_photos: false,
    can_send_polls: false,
    can_send_video_notes: false,
    can_send_videos: false,
    can_send_voice_notes: false,
    can_invite_users: false,
    can_pin_messages: false,
    can_change_info: false,
    can_add_web_page_previews: false,
    can_manage_topics: false,
};

/**
 * Mutes or bans the sender, as the chat has set it for text or for media. Admins are never punished.
 * Pass `isText` when the offence is not what the message looks like, such as a blocked GIF with a caption.
 */
export async function restrictMember(
    ctx: MyGroupContext,
    // Not matchFilter(":text"): it does not match edited messages.
    isText: boolean = ctx.txt !== undefined,
): Promise<void> {
    const { settings } = ctx.chat;
    const type = isText ? settings.ru_restrict_type : settings.media_restrict_type;
    if (type === "off") return;

    const seconds = isText ? settings.ru_restrict_time : settings.media_restrict_time;
    const until_date = Date.now() / 1000 + seconds;
    try {
        if (await isSenderAdmin(ctx)) return;
        if (type === "mute") {
            // Telegram cannot mute a channel: removing its message is all there is.
            if (!ctx.senderChat) await ctx.restrictAuthor(MUTED, { until_date });
        } else if (ctx.senderChat) {
            await ctx.banChatSenderChat(ctx.senderChat.id);
        } else {
            await ctx.banAuthor({ until_date });
        }
    } catch (e) {
        logger.error(e);
    }
}

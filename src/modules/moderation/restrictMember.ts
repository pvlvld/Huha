import type { ChatPermissions } from "@grammyjs/types";
import type { MyGroupContext } from "../../core/context";
import { isFromAdmin } from "../../core/permissions";
import { logger } from "../../core/logger";

const mute_permissions: ChatPermissions = {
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

const restrictMember = {
    mute: async (ctx: MyGroupContext, isText?: boolean) => {
        // Telegram cannot mute a channel: removing its message is all there is.
        if (ctx.senderChat || (await isFromAdmin(ctx))) return false;

        return ctx
            .restrictAuthor(mute_permissions, {
                until_date: getUntilDate(ctx, isText),
            })
            .catch((e) => {
                logger.error(e);
                return false;
            });
    },

    ban: async (ctx: MyGroupContext, isText?: boolean) => {
        if (await isFromAdmin(ctx)) return false;
        if (ctx.senderChat) {
            return ctx.banChatSenderChat(ctx.senderChat.id).catch((e) => {
                logger.error(e);
                return false;
            });
        }
        return ctx.banAuthor({ until_date: getUntilDate(ctx, isText) }).catch((e) => {
            logger.error(e);
            return false;
        });
    },

    // Pass `isText` when the offence is not what the message looks like, such as a blocked GIF with a caption.
    settings_based: async (
        ctx: MyGroupContext,
        // Not matchFilter(":text"): it does not match edited messages.
        isText: boolean = ctx.txt !== undefined,
    ): Promise<boolean> => {
        if (await isFromAdmin(ctx)) return false;

        const restrict_type = isText
            ? ctx.chat.settings.ru_restrict_type
            : ctx.chat.settings.media_restrict_type;

        switch (restrict_type) {
            case "off":
                return new Promise(() => false);

            case "mute":
                return restrictMember.mute(ctx, isText);

            case "ban":
                return restrictMember.ban(ctx, isText);
        }
    },
};

function getUntilDate(ctx: MyGroupContext, isText?: boolean) {
    if (isText === undefined) {
        return 0;
    }

    return (
        Date.now() / 1000 +
        (isText ? ctx.chat.settings.ru_restrict_time : ctx.chat.settings.media_restrict_time)
    );
}

export default restrictMember;

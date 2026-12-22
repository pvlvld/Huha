import { Composer } from "grammy";
import { bangCommands } from "../../core/commands";
import type { MyContext, MyGroupContext } from "../../core/context";
import { logger } from "../../core/logger";
import { isOwner } from "../../core/permissions";
import { forwardToChat, ping, setLocaleBotName, showStatus } from "./bot.handlers";
import {
    cleanGroups,
    leaveChat,
    logChatInfo,
    showIds,
    showModerators,
    showOwner,
} from "./chats.handlers";
import { banStickerPack, deleteMessage, editRuWords, wipeUser } from "./moderation.handlers";

/**
 * The bot owner's "!" commands. Only `bangCommands` checks who is asking: the handlers must not be
 * reachable any other way.
 */
export function createOwnerToolsModule() {
    const composer = new Composer<MyContext>();

    // In any chat.
    composer.use(
        bangCommands(isOwner, {
            id: showIds,
            leave: leaveChat,
            rs: banStickerPack,
            setLocaleBotName,
        }),
    );

    composer.chatType(["group", "supergroup"]).use(
        bangCommands<MyGroupContext>(isOwner, {
            owner: showOwner,
            admins: showModerators,
            chat_info: logChatInfo,
            // Takes minutes, so the update does not wait: that would hold up a shutdown.
            clean_groups: (ctx) => void cleanGroups(ctx).catch((e) => logger.error(e)),
            wipe: wipeUser,
            del: deleteMessage,
            t: editRuWords,
            status: showStatus,
            ping,
            hforward: forwardToChat,
        }),
    );

    return composer;
}

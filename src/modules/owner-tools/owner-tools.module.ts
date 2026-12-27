import { Composer } from "grammy";
import { bangCommands } from "../../core/commands";
import type { MyContext, MyGroupContext } from "../../core/context";
import { logger } from "../../core/logger";
import { isOwner } from "../../core/permissions";
import { echo } from "./echo.handlers";
import { cleanGroups, showIds } from "./chats.handlers";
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
            rs: banStickerPack,
        }),
    );

    composer.chatType(["group", "supergroup"]).use(
        bangCommands<MyGroupContext>(isOwner, {
            // Takes minutes, so the update does not wait: that would hold up a shutdown.
            clean_groups: (ctx) => void cleanGroups(ctx).catch((e) => logger.error(e)),
            wipe: wipeUser,
            del: deleteMessage,
            t: editRuWords,
            echo,
        }),
    );

    return composer;
}

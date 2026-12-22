import { Composer } from "grammy";
import { bangCommands } from "../../core/commands";
import type { MyContext, MyGroupContext } from "../../core/context";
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
 * reachable any other way. `void` marks those the update does not wait for.
 */
export function createOwnerToolsModule() {
    const composer = new Composer<MyContext>();

    // In any chat.
    composer.use(
        bangCommands(isOwner, {
            id: showIds,
            leave: (ctx) => void leaveChat(ctx),
            rs: banStickerPack,
            setLocaleBotName: (ctx) => void setLocaleBotName(ctx),
        }),
    );

    composer.chatType(["group", "supergroup"]).use(
        bangCommands<MyGroupContext>(isOwner, {
            owner: (ctx) => void showOwner(ctx),
            admins: (ctx) => void showModerators(ctx),
            chat_info: logChatInfo,
            clean_groups: (ctx) => void cleanGroups(ctx),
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

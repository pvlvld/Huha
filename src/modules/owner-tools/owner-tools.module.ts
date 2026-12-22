import { Composer, matchFilter } from "grammy";
import { bangCommands } from "../../core/commands";
import type { MyContext, MyGroupContext } from "../../core/context";
import { isOwner } from "../../core/permissions";
import { banStickers } from "./banStickers";
import { cleanGroups } from "./cleanGroups";
import { deleteMessage } from "./deleteMessage";
import getChatAdminsClickable from "./getChatAdminsClickable";
import getChatOwnerClickable from "./getChatOwnerClickable";
import { getId_cmd } from "./getId";
import { hforward } from "./hforward";
import { leave } from "./leave";
import { logChatInfo } from "./logChatInfo";
import ping from "./ping";
import setLocaleBotName from "./setLocaleBotName";
import status from "./status";
import { trieCommand } from "./trieCommand";
import { wipeUser } from "./wipeUser";

export function createOwnerToolsModule() {
    const composer = new Composer<MyContext>();

    composer.use(
        bangCommands(isOwner, {
            leave: (ctx) => void leave(ctx),
            rs: (ctx) => void banStickers(ctx),
            setLocaleBotName: (ctx) => {
                if (matchFilter(":text")(ctx)) setLocaleBotName(ctx);
            },
            //@ts-expect-error
            id: (ctx) => getId_cmd(ctx),
        }),
    );

    composer.chatType(["group", "supergroup"]).use(
        bangCommands<MyGroupContext>(isOwner, {
            wipe: (ctx) => wipeUser(ctx),
            owner: (ctx) => void getChatOwnerClickable(ctx),
            admins: (ctx) => void getChatAdminsClickable(ctx),
            chat_info: (ctx) => logChatInfo(ctx),
            del: (ctx) => void deleteMessage(ctx),
            clean_groups: (ctx) => void cleanGroups(ctx),
            status: (ctx) => status(ctx),
            ping: (ctx) => ping(ctx),
            t: (ctx) => trieCommand(ctx),
            hforward: (ctx) => hforward(ctx),
        }),
    );

    return composer;
}

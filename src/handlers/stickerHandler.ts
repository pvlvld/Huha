import config from "../config";
import type { MyGroupContext } from "../core/context";
import { reportError } from "../core/errors";
import { logger } from "../core/logger";
import { RU_STICKERS } from "../consts/restricted.stickers";
import { isFromAdmin } from "../core/permissions";
import { Filter } from "grammy";
import restrictMember from "../helpers/restrictMember";
import MessageStats from "../utils/messageStats";

export async function stickerHandler(ctx: Filter<MyGroupContext, ":sticker">): Promise<boolean> {
    if (!ctx.msg?.sticker?.set_name) return false;
    if (!ctx.chat.settings.stickers) return false;

    if (ctx.chat.settings.ignore_admins) {
        if (await isFromAdmin(ctx)) return false;
    }

    const set_name = ctx.msg.sticker.set_name.toLowerCase();
    const restricted = isRestricted(set_name);

    if (config.DEBUG) {
        logger.debug(
            `\nSTICKER SET: ${set_name}\nFromID: ${ctx.from?.id} username: ${ctx.from?.username}\nRestricted: ${restricted}`,
        );
    }

    if (restricted) {
        //TODO: ignore admins
        restrictMember.settings_based(ctx);

        ctx.api
            .deleteMessage(ctx.chat.id, ctx.msg.message_id)
            .catch((err: any) => reportError(ctx.api, err, ctx.chat, stickerHandler.name));

        MessageStats.count_del_msg();

        logger.info(`Stick: ${set_name}\nFrom: ${JSON.stringify(ctx.from)}`);
        return true;
    }
    return false;
}

function isRestricted(set_name: string) {
    return RU_STICKERS.indexOf(set_name) !== -1;
}

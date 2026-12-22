import type { Filter } from "grammy";
import config from "../../config";
import type { MyGroupContext } from "../../core/context";
import { reportError } from "../../core/errors";
import { logger } from "../../core/logger";
import { MessageStats } from "../stats";
import { RU_GIFS, RU_STICKERS } from "./blocklists.repository";
import { isExempt } from "./permissions";
import { restrictMember } from "./restrict-member.service";

/** True if the GIF was blocked and removed. */
export async function gifHandler(ctx: Filter<MyGroupContext, ":animation">): Promise<boolean> {
    const file_unique_id = ctx.msg?.document?.file_unique_id;
    if (!file_unique_id) return false;
    if (!ctx.chat.settings.gif) return false;
    if (await isExempt(ctx)) return false;

    const restricted = RU_GIFS.has(file_unique_id);
    if (config.DEBUG) {
        logger.debug(
            `\nGIF ID: ${file_unique_id}\nFromID: ${ctx.from.id} username: ${ctx.from?.username}\nRestricted: ${restricted}`,
        );
    }
    if (!restricted) return false;

    removeBlocked(ctx, gifHandler.name);
    logger.info(`Restricted GIF\nFrom: ${JSON.stringify(ctx.from)}`);
    return true;
}

/** True if the sticker was blocked and removed. */
export async function stickerHandler(ctx: Filter<MyGroupContext, ":sticker">): Promise<boolean> {
    if (!ctx.msg?.sticker?.set_name) return false;
    if (!ctx.chat.settings.stickers) return false;
    if (await isExempt(ctx)) return false;

    const set_name = ctx.msg.sticker.set_name.toLowerCase();
    const restricted = RU_STICKERS.has(set_name);
    if (config.DEBUG) {
        logger.debug(
            `\nSTICKER SET: ${set_name}\nFromID: ${ctx.from?.id} username: ${ctx.from?.username}\nRestricted: ${restricted}`,
        );
    }
    if (!restricted) return false;

    removeBlocked(ctx, stickerHandler.name);
    logger.info(`Stick: ${set_name}\nFrom: ${JSON.stringify(ctx.from)}`);
    return true;
}

function removeBlocked(ctx: MyGroupContext, reporter: string) {
    // By the media rule, whatever caption it has.
    restrictMember(ctx, false);
    ctx.api
        .deleteMessage(ctx.chat.id, ctx.msg!.message_id)
        .catch((err) => reportError(ctx.api, err, ctx.chat, reporter));
    MessageStats.countDeletedMessage();
}

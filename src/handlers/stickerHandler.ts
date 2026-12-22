import type { MyGroupContext } from "../types/context";
import { bot } from "../bot";
import { errorHandler } from "./errorHandler";
import { IS_DEBUG } from "../consts/const";
import { RU_STICKERS } from "../consts/restricted.stickers";
import { isFromAdmin } from "../helpers/isFromAdmin";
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

    if (IS_DEBUG()) {
        console.debug(
            `\nSTICKER SET: ${set_name}\nFromID: ${ctx.from?.id} username: ${ctx.from?.username}\nRestricted: ${restricted}`,
        );
    }

    if (restricted) {
        //TODO: ignore admins
        restrictMember.settings_based(ctx);

        bot.api
            .deleteMessage(ctx.chat.id, ctx.msg.message_id)
            .catch((err: any) => errorHandler(err, ctx.chat, stickerHandler.name));

        MessageStats.count_del_msg();

        console.log(`Stick: ${set_name}\nFrom: ${JSON.stringify(ctx.from)}`);
        return true;
    }
    return false;
}

function isRestricted(set_name: string) {
    return RU_STICKERS.indexOf(set_name) !== -1;
}

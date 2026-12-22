import type { NextFunction } from "grammy";
import type { MyContext } from "../../core/context";
import { getChatSettings } from "./chat-settings.service";

export async function addGroupSettings(ctx: MyContext, next: NextFunction) {
    if (ctx.chat?.type === "group" || ctx.chat?.type === "supergroup") {
        ctx.chat.settings = await getChatSettings(ctx.api, BigInt(ctx.chat.id), true);
    }

    await next();
}

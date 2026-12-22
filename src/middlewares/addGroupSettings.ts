import type { NextFunction } from "grammy";
import type { MyContext } from "../types/context";
import { getChatSettings } from "../helpers/chatSettings";

export async function addGroupSettings(ctx: MyContext, next: NextFunction) {
    if (ctx.chat && ["group", "supergroup"].includes(ctx.chat.type)) {
        //@ts-expect-error
        ctx.chat.settings = await getChatSettings(BigInt(ctx.chat.id), true);
    }

    await next();
}

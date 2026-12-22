import type { Filter } from "grammy";
import type { MyContext } from "../../core/context";
import { getChatSettings } from "../chat-settings";

export async function onJoinRequest(ctx: Filter<MyContext, "chat_join_request">) {
    const settings = await getChatSettings(ctx.api, BigInt(ctx.chat.id), true);

    // An IETF tag: "ru-RU" is Russian too.
    switch (ctx.from.language_code?.split("-")[0]) {
        case "uk":
            if (settings.join_allow_uk) await ctx.approveChatJoinRequest(ctx.from.id);
            break;

        case "ru":
            if (settings.join_decline_ru) await ctx.declineChatJoinRequest(ctx.from.id);
            break;

        default:
            if (settings.join_allow_other) await ctx.approveChatJoinRequest(ctx.from.id);
            break;
    }
}

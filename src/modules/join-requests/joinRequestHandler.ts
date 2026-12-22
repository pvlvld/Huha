import { Filter } from "grammy";
import { MyContext } from "../../core/context";
import { getChatSettings } from "../chat-settings/chatSettings";

async function joinRequestHandler(ctx: Filter<MyContext, "chat_join_request">) {
    const chat_settings = await getChatSettings(ctx.api, BigInt(ctx.chat.id), true);

    // An IETF tag: "ru-RU" is Russian too.
    switch (ctx.from.language_code?.split("-")[0]) {
        case "uk":
            if (chat_settings.join_allow_uk) approveJoin(ctx);
            break;

        case "ru":
            if (chat_settings.join_decline_ru) declineJoin(ctx);
            break;

        default:
            if (chat_settings.join_allow_other) approveJoin(ctx);
            break;
    }
}

function approveJoin(ctx: Filter<MyContext, "chat_join_request">) {
    return ctx.approveChatJoinRequest(ctx.from.id);
}

function declineJoin(ctx: Filter<MyContext, "chat_join_request">) {
    return ctx.declineChatJoinRequest(ctx.from.id);
}

export default joinRequestHandler;

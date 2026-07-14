import type { Filter } from "grammy";
import type { MyContext, MyGroupContext } from "../types/context";
import { bot } from "../bot";
import { CHAT_WELCOME_MESSAGES } from "../consts/chatWelcomeMesages";
import { insertMessageTemplate } from "../helpers/insertMessageTemplates";
import { userHandler } from "./userHandler";

// TODO: implement possibility to use menus

function getChatWelcomeMessage(chat_id: number): string {
    const CHAT_WELCOME_MESSAGE = CHAT_WELCOME_MESSAGES[chat_id];
    return CHAT_WELCOME_MESSAGE;
}

export async function newChatMemberHandler(ctx: Filter<MyContext, "message:new_chat_members">) {
    Object.defineProperty(ctx, "from", { value: ctx.msg.new_chat_members[0] });
    const isBadUser = userHandler(ctx as MyGroupContext);

    const RAW_WELCOME_MESSAGE = getChatWelcomeMessage(ctx.chat.id);
    if (!RAW_WELCOME_MESSAGE) return;

    const FORMATTED_WELCOME_MESSAGE = insertMessageTemplate(RAW_WELCOME_MESSAGE, ctx);

    const greetingMsg = ctx.reply(FORMATTED_WELCOME_MESSAGE, {
        reply_to_message_id: ctx.msg?.message_id,
        parse_mode: "Markdown",
    });
    if (await isBadUser) bot.api.deleteMessage(ctx.chat.id, (await greetingMsg).message_id);
}

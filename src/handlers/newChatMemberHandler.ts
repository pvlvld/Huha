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
    // Telegram lists everybody added at once in one message. The checks and the greeting read `ctx.from`,
    // so each of them gets a context of their own.
    const [newcomer, ...others] = ctx.msg.new_chat_members.map(
        (member): typeof ctx => Object.create(ctx, { from: { value: member } })
    );
    const isBadUser = userHandler(newcomer as MyGroupContext);

    const RAW_WELCOME_MESSAGE = getChatWelcomeMessage(ctx.chat.id);
    if (RAW_WELCOME_MESSAGE) {
        const FORMATTED_WELCOME_MESSAGE = insertMessageTemplate(RAW_WELCOME_MESSAGE, newcomer);

        const greetingMsg = ctx.reply(FORMATTED_WELCOME_MESSAGE, {
            reply_to_message_id: ctx.msg?.message_id,
            parse_mode: "Markdown",
        });
        if (await isBadUser) bot.api.deleteMessage(ctx.chat.id, (await greetingMsg).message_id);
    }

    await isBadUser;
    // One after another, so that a raid does not turn into a burst of parallel requests.
    for (const other of others) await userHandler(other as MyGroupContext);
}

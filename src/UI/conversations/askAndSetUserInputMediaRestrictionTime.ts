import { logger } from "../../core/logger";
import type { Api } from "grammy";
import { refuseSettings } from "../../helpers/settingsAccess";
import { updateChatSettingsParam } from "../../helpers/chatSettings";
import { type MyContext, type MyConversation } from "../../core/context";

function askAndSetUserInputMediaRestrictionTime(api: Api) {
    // The bot's own API, not `ctx.api`: the plugin would record and replay the calls of the latter.
    return async function askAndSetUserInputMediaRestrictionTime(
        conversation: MyConversation,
        ctx: MyContext,
    ) {
        if (ctx.chat?.type !== "private") return;

        const userInputMsg = await conversation.wait();
        const chatIdMsg = userInputMsg?.msg?.reply_to_message;
        if (!chatIdMsg) return;
        const chatIdMatch = chatIdMsg.text?.match(/-\d+$/);
        if (!chatIdMatch) return;

        userInputMsg.deleteMessage().catch(() => {});
        ctx.api.deleteMessage(ctx.chat.id, chatIdMsg.message_id).catch(() => {});

        let newRestrictionTime = parseInt(userInputMsg.msg.text || "");
        if (Number.isNaN(newRestrictionTime)) return;

        // restriction time shorter than 0 and longer than 366days will be infinite
        // https://core.telegram.org/bots/api#restrictchatmember
        newRestrictionTime = newRestrictionTime > 29 ? newRestrictionTime : 0;
        newRestrictionTime = newRestrictionTime > 31622400 ? 0 : newRestrictionTime;

        const chat_id = BigInt(chatIdMatch[0]);

        if (await refuseSettings(ctx, chat_id)) return;

        await updateChatSettingsParam(
            api,
            chat_id,
            {
                media_restrict_time: newRestrictionTime,
            },
            BigInt(ctx.chat.id),
        );

        ctx.reply(`Встановлено час покарання ${newRestrictionTime}с.`, {
            parse_mode: "Markdown",
        }).catch((e) => {
            logger.error(e);
        });
    };
}

export default askAndSetUserInputMediaRestrictionTime;

import type { Api } from "grammy";
import { refuseSettings } from "../../helpers/settingsAccess";
import { updateChatSettingsParam } from "../../helpers/chatSettings";
import { type MyContext, type MyConversation } from "../../core/context";
import numberRangeLimiter from "../../utils/numberRangeLimiter";

export function askAndSetUserInputTtl(api: Api) {
    // The bot's own API, not `ctx.api`: the plugin would record and replay the calls of the latter.
    return async function askAndSetUserInputTtl(conversation: MyConversation, ctx: MyContext) {
        if (ctx.chat?.type !== "private") return;

        const userInputMsg = await conversation.wait();
        const chatIdMsg = userInputMsg?.msg?.reply_to_message;
        if (!chatIdMsg) return;
        const chatIdMatch = chatIdMsg.text?.match(/-\d+$/);
        if (!chatIdMatch) return;

        userInputMsg.deleteMessage().catch(() => {});
        ctx.api.deleteMessage(ctx.chat.id, chatIdMsg.message_id).catch(() => {});

        let newTtl = parseInt(userInputMsg.msg.text || "");
        if (Number.isNaN(newTtl)) return;

        newTtl = numberRangeLimiter(newTtl, 5, 1800);

        const chat_id = BigInt(chatIdMatch[0]);

        if (await refuseSettings(ctx, chat_id)) return;

        await updateChatSettingsParam(api, chat_id, { reply_ttl: newTtl }, BigInt(ctx.chat.id));

        ctx.reply(
            `Встановлено затримку \\${newTtl}с\\.\n||Меню не оновлюється автоматично, щоб зробити це вручну, натисніть на кнопку з затримкою\\.||`,
            {
                parse_mode: "MarkdownV2",
            },
        ).catch(() => {});
    };
}

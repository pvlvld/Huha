import { logger } from "../../core/logger";
import type { Api } from "grammy";
import { GrammyError } from "grammy";
import { type MyContext, type MyConversation } from "../../core/context";
import { refuseSettings } from "../../helpers/settingsAccess";
import { getChatSettings, updateChatSettingsParam } from "../../helpers/chatSettings";
import { insertMessageTemplate } from "../../helpers/insertMessageTemplates";

export function askAndSetUserInputReply(api: Api) {
    // The bot's own API, not `ctx.api`: the plugin would record and replay the calls of the latter.
    return async function askAndSetUserInputReply(conversation: MyConversation, ctx: MyContext) {
        if (ctx.chat?.type !== "private") return;

        const userInputMsg = await conversation.wait();
        const chatIdMsg = userInputMsg?.msg?.reply_to_message;
        if (!chatIdMsg) return;
        const chatIdMatch = chatIdMsg.text?.match(/-\d+$/);
        if (!chatIdMatch) return;

        userInputMsg.deleteMessage().catch(() => {});
        ctx.api.deleteMessage(ctx.chat.id, chatIdMsg.message_id).catch(() => {});

        let newReply = userInputMsg.msg?.text;
        if (!newReply) return;

        const chat_id = BigInt(chatIdMatch[0]);

        if (await refuseSettings(ctx, chat_id)) return;

        const chat_settings = await getChatSettings(api, chat_id);

        if (newReply.length > chat_settings.reply_max_length) {
            ctx.reply(
                `Довжина відповіді ${newReply.length}. Максимальна довжина ${chat_settings.reply_max_length}`,
            );
            return;
        }

        const limitReached = `Досягнуто максимальної кількості відповідей ${chat_settings.reply_max_amount}. Видаліть одну з наявних.`;
        if (chat_settings.reply_msg.length >= chat_settings.reply_max_amount) {
            ctx.reply(limitReached);
            return;
        }

        // The confirmation shows the text as a warning would, so Telegram itself checks its HTML before it is saved.
        let preview;
        try {
            preview = await ctx.reply(
                `Додано відповідь: ${insertMessageTemplate(newReply, ctx)}.`,
                {
                    parse_mode: "HTML",
                },
            );
        } catch (e) {
            if (e instanceof GrammyError && e.description.includes("can't parse entities")) {
                await ctx
                    .reply(
                        `Відповідь не збережено: Telegram не приймає її HTML-розмітку. Перевірте, чи всі теги підтримуються та закриті, а знак "<" поза тегами записано як &lt;\n\n${e.description}`,
                    )
                    .catch(() => {});
                return;
            }
            logger.error(e);
        }

        const added = await updateChatSettingsParam(
            api,
            chat_id,
            ({ reply_msg, reply_max_amount }) =>
                reply_msg.length < reply_max_amount
                    ? { reply_msg: [...reply_msg, newReply] }
                    : undefined,
            BigInt(ctx.chat.id),
        );

        if (!added) {
            // Another admin filled the list in the meantime.
            if (preview)
                await ctx.api.deleteMessage(preview.chat.id, preview.message_id).catch(() => {});
            ctx.reply(limitReached);
        }
    };
}

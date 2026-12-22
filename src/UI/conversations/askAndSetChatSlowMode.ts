import { logger } from "../../core/logger";
import type { Api } from "grammy";
import moment from "moment";
import { refuseSettings } from "../../helpers/settingsAccess";
import { updateChatSettingsParam } from "../../helpers/chatSettings";
import { type MyContext, type MyConversation } from "../../core/context";
import redis from "../../infra/redis";
import { getSlowModeRestrictionKeyBase } from "../../helpers/slowMode";

const weekInMinutes = 7 * 24 * 60;
function askAndSetChatSlowMode(api: Api) {
    // The bot's own API, not `ctx.api`: the plugin would record and replay the calls of the latter.
    return async function askAndSetChatSlowMode(conversation: MyConversation, ctx: MyContext) {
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

        newRestrictionTime = newRestrictionTime > 0 ? newRestrictionTime : 0;
        newRestrictionTime =
            newRestrictionTime > weekInMinutes ? weekInMinutes : newRestrictionTime;

        const chat_id = BigInt(chatIdMatch[0]);

        if (await refuseSettings(ctx, chat_id)) return;

        await updateChatSettingsParam(
            api,
            chat_id,
            {
                slow_mode_minutes: newRestrictionTime,
            },
            BigInt(ctx.chat.id),
        );
        moment.locale("uk");
        const answer = newRestrictionTime
            ? `Встановлено час затримки ${moment.duration(newRestrictionTime, "minutes").humanize()}.`
            : "Затримка 0: повільний режим вимкнено.";
        ctx.reply(answer, {
            parse_mode: "Markdown",
        }).catch((e) => {
            logger.error(e);
        });
        redis
            .deleteKeysByPattern(`${getSlowModeRestrictionKeyBase(Number(chat_id))}*`)
            .catch((e) => {
                logger.error(e);
            });
    };
}

export default askAndSetChatSlowMode;

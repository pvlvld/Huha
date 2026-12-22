import { defaultFormat } from "./../../../node_modules/moment/moment.d";
import moment from "moment";
import { isGroupAdmin } from "../../handlers/privateChatHandler";
import { updateChatSettingsParam } from "../../helpers/chatSettings";
import { type MyContext, type MyConversation } from "../../types/context";
import redis from "../../db/redis";
import { getSlowModeRestrictionKeyBase } from "../menus/bot/settings-slow-mode";

const weekInMinutes = 7 * 24 * 60;
async function askAndSetChatSlowMode(conversation: MyConversation, ctx: MyContext) {
    if (ctx.chat?.type !== "private") return;

    const userInputMsg = await conversation.wait();
    const chatIdMsg = userInputMsg?.msg?.reply_to_message;
    if (!chatIdMsg) return;

    userInputMsg.deleteMessage().catch(() => {});
    ctx.api.deleteMessage(ctx.chat.id, chatIdMsg.message_id).catch(() => {});

    let newRestrictionTime = parseInt(userInputMsg.msg.text || "");
    if (Number.isNaN(newRestrictionTime)) return;

    newRestrictionTime = newRestrictionTime > 0 ? newRestrictionTime : 0;
    newRestrictionTime = newRestrictionTime > weekInMinutes ? weekInMinutes : newRestrictionTime;

    const requestMsgText = chatIdMsg.text;
    if (!requestMsgText) return;

    const chat_id = BigInt(requestMsgText.substring(requestMsgText.lastIndexOf("-")));
    if (!chat_id) return;

    if (!(await isGroupAdmin(BigInt(ctx.chat.id), chat_id))) return;

    await updateChatSettingsParam(
        chat_id,
        {
            slow_mode_minutes: newRestrictionTime,
        },
        BigInt(ctx.chat.id)
    );
    moment.locale("uk");
    ctx.reply(`Встановлено час затримки ${moment.duration(newRestrictionTime, "minutes").humanize()}.`, {
        parse_mode: "Markdown",
    }).catch((e) => {
        console.error(e);
    });
    redis.deleteKeysByPattern(`${getSlowModeRestrictionKeyBase(Number(chat_id))}*`).catch((e) => {
        console.error(e);
    });
}

export default askAndSetChatSlowMode;

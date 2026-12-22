import { bot } from "../bot";
import { DADDY } from "../consts/const";
import { deleteMessage } from "../helpers/deleteMessage";
import { MyGroupContext } from "../types/context";

export async function logChatInfo(ctx: MyGroupContext) {
    if (!ctx.msg || ctx.from?.id !== DADDY) return;

    deleteMessage(BigInt(ctx.chat.id), ctx.msg.message_id);
    console.log(ctx.chat);
    console.log("");
    console.log(await ctx.getChatMember(bot.botInfo.id));
}

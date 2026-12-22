import { reportError } from "../../core/errors";
import { deleteMessage } from "../moderation/deleteMessage";
import { sendMessage } from "../moderation/sendMessage";
import { MyGroupContext } from "../../core/context";
import { Filter } from "grammy";

const text = "Українізувати тг -> t.me/setlanguage/uk";

export async function getUkrainianTelegramLang(
    ctx: Filter<MyGroupContext, ":text">,
    deleteCommand: boolean,
) {
    if (ctx.msg.reply_to_message) {
        await sendMessage(ctx.msg.reply_to_message.message_id, ctx, text, false, 0).catch(
            (err): any => reportError(ctx.api, err, ctx.chat, getUkrainianTelegramLang.name),
        );
    } else {
        await sendMessage(ctx.msg.message_id, ctx, text, false, 0).catch((err): any =>
            reportError(ctx.api, err, ctx.chat, getUkrainianTelegramLang.name),
        );
    }

    if (deleteCommand) deleteMessage(ctx.api, BigInt(ctx.chat.id), ctx.msg.message_id);
}

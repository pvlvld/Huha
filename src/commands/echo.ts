import { DADDY } from "../consts/const";
import { MyGroupContext } from "../types/context";

async function echo(ctx: MyGroupContext) {
    if (ctx.from?.id !== DADDY) {
        return;
    }

    ctx.deleteMessage().catch((e) => {});
    const text_parts = (ctx.msg?.text ?? ctx.msg?.caption)!.split(" ");
    text_parts.shift();
    await ctx
        .reply(text_parts.join(" "), {
            reply_parameters: {
                allow_sending_without_reply: true,
                message_id: ctx.msg?.reply_to_message?.message_id || -1,
            },
        })
        .catch((e) => {});
}

export { echo };

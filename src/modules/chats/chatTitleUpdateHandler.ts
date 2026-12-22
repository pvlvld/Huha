import { Filter } from "grammy";
import prisma from "../../infra/prisma";
import { MyContext } from "../../core/context";

async function chatTitleUpdateHandler(ctx: Filter<MyContext, ":new_chat_title">) {
    if (ctx.chat && ["group", "supergroup"].includes(ctx.chat.type)) {
        await prisma.group.update({
            where: {
                id: BigInt(ctx.chat.id),
            },
            data: {
                name: ctx.msg.new_chat_title,
            },
        });
    }
}

export { chatTitleUpdateHandler };

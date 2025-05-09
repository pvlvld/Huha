import { Filter } from "grammy";
import prisma from "../db/prisma";
import { MyContext } from "../types/context";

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

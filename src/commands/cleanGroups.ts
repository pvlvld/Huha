import { GrammyError } from "grammy";
import { bot } from "../bot";
import prisma from "../db/prisma";
import sleep from "../utils/sleep";
import { removeAdminsWithoutGroups } from "../db/admin";
import { DADDY } from "../consts/const";
import { MyGroupContext } from "../types/context";
import { autoRetry } from "@grammyjs/auto-retry";

export async function cleanGroups(ctx: MyGroupContext) {
    let delGroupsCounter = 0;

    const groups = await prisma.group.findMany({ select: { id: true } });

    console.log(`Found ${groups.length} groups. Start cleaning!`);
    ctx.api.config.use(autoRetry());
    for (let i = 0; i < groups.length; i++) {
        if (await isBotLeft(ctx, Number(groups[i].id))) {
            delGroupsCounter++;
            await prisma.group.delete({ where: { id: groups[i].id } }).catch(() => {});
            console.log(`Deleted group ${groups[i].id}`);
        }
    }

    const resultMsg = `Finished group cleaning!\n\nBefore: ${groups.length}\nAfter:${
        groups.length - delGroupsCounter
    }\nDeleted:${delGroupsCounter}`;

    console.log(resultMsg);
    bot.api.sendMessage(DADDY, resultMsg);

    removeAdminsWithoutGroups();
}

async function isBotLeft(ctx: MyGroupContext, chat_id: number): Promise<boolean> {
    try {
        return !(await ctx.api.getChat(chat_id));
    } catch (error) {
        if (!(error instanceof GrammyError)) {
            console.error(error);
            return false;
        }

        // bot was kicked / not a member / group chat was deleted
        if (error.error_code === 403) {
            return true;
        }
        if (error.description.includes("chat not found")) {
            return true;
        }
        if (error.description.includes("migrat") || error.description.includes("supergr")) {
            return true;
        }
    }
    return false;
}

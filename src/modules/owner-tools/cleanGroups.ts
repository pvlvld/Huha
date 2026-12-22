import { GrammyError } from "grammy";
import { logger } from "../../core/logger";
import prisma from "../../infra/prisma";
import sleep from "../../core/sleep";
import { removeAdminsWithoutGroups } from "../chats/admin";
import config from "../../config";
import { MyGroupContext } from "../../core/context";
import { autoRetry } from "@grammyjs/auto-retry";

export async function cleanGroups(ctx: MyGroupContext) {
    let delGroupsCounter = 0;

    const groups = await prisma.group.findMany({ select: { id: true } });

    logger.info(`Found ${groups.length} groups. Start cleaning!`);
    ctx.api.config.use(autoRetry());
    for (let i = 0; i < groups.length; i++) {
        if (await isBotLeft(ctx, Number(groups[i].id))) {
            delGroupsCounter++;
            await prisma.group.delete({ where: { id: groups[i].id } }).catch(() => {});
            logger.info(`Deleted group ${groups[i].id}`);
        }
    }

    const resultMsg = `Finished group cleaning!\n\nBefore: ${groups.length}\nAfter:${
        groups.length - delGroupsCounter
    }\nDeleted:${delGroupsCounter}`;

    logger.info(resultMsg);
    ctx.api.sendMessage(config.DADDY, resultMsg);

    removeAdminsWithoutGroups();
}

async function isBotLeft(ctx: MyGroupContext, chat_id: number): Promise<boolean> {
    try {
        return !(await ctx.api.getChat(chat_id));
    } catch (error) {
        if (!(error instanceof GrammyError)) {
            logger.error(error);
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

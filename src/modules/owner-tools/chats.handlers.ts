import { autoRetry } from "@grammyjs/auto-retry";
import { GrammyError, type HearsContext } from "grammy";
import config from "../../config";
import type { MyContext, MyGroupContext } from "../../core/context";
import { logger } from "../../core/logger";
import prisma from "../../infra/prisma";
import { dbAdmin, dbGroup, forgetChat } from "../chats";

export async function showIds(ctx: HearsContext<MyContext>) {
    const reply = ctx.msg.reply_to_message;
    const replyToId = reply?.from?.id;
    const photoId = reply?.photo?.at(-1)?.file_id;
    const animationId = reply?.animation?.file_unique_id;

    await ctx
        .reply(
            `
chat id: ${ctx.chat.id}
user id: ${ctx.from?.id}
${replyToId ? `reply to user id: ${replyToId}` : ""}
${photoId ? `photo id: ${photoId}` : ""}
${animationId ? `gif uid: ${animationId}` : ""}`,
        )
        .catch(() => {});
}

/** Forgets the groups the bot is no longer in. */
export async function cleanGroups(ctx: HearsContext<MyGroupContext>) {
    const groups = await prisma.group.findMany({ select: { id: true } });
    let deleted = 0;

    logger.info(`Found ${groups.length} groups. Start cleaning!`);
    // One request per group runs into the rate limit, which must not count as an answer.
    ctx.api.config.use(autoRetry());
    for (const { id } of groups) {
        if (!(await isBotGone(ctx, Number(id)))) continue;
        deleted++;
        await dbGroup.remove(id);
        forgetChat(id);
        logger.info(`Deleted group ${id}`);
    }

    const result = `Finished group cleaning!\n\nBefore: ${groups.length}\nAfter:${
        groups.length - deleted
    }\nDeleted:${deleted}`;

    logger.info(result);
    await dbAdmin.removeAdminsWithoutGroups();
    await ctx.api.sendMessage(config.DADDY, result);
}

/** True only when Telegram says so: any other failure keeps the group. */
async function isBotGone(ctx: MyGroupContext, chatId: number) {
    try {
        await ctx.api.getChat(chatId);
        return false;
    } catch (error) {
        if (!(error instanceof GrammyError)) {
            logger.error(error);
            return false;
        }
        // Kicked, the chat was deleted, or it became a supergroup with another id.
        return error.error_code === 403 || /chat not found|migrat|supergr/.test(error.description);
    }
}

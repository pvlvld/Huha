import { autoRetry } from "@grammyjs/auto-retry";
import { GrammyError, type HearsContext } from "grammy";
import config from "../../config";
import type { MyContext, MyGroupContext } from "../../core/context";
import Escape from "../../core/escape";
import { logger } from "../../core/logger";
import { parseCmdArgs } from "../../core/parse-cmd-args";
import { userLink } from "../../core/user-link";
import prisma from "../../infra/prisma";
import { dbAdmin, dbGroup, forgetChat, getChatAdmins } from "../chats";
import { deleteMessage } from "../moderation";
import { LEAVE_REASON } from "./owner-tools.texts";

/** A file the original bot has uploaded. Other bots are refused it and say only the words. */
const LEAVE_PHOTO_ID =
    "AgACAgIAAxkBAAIEM2TNvLEnY0ug9kSzWkfdblyBJ8qSAAJcyzEbcdVxSjL1AkiIh9rXAQADAgADeAADLwQ";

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

/** Admins of the chat named after the command, or undefined when no chat id is there. */
async function adminsOfNamedChat(ctx: HearsContext<MyContext>) {
    const [chatId] = parseCmdArgs(ctx.msg.text ?? "");
    if (!/^-?\d+$/.test(chatId ?? "")) return;
    return [...(await getChatAdmins(ctx.api, BigInt(chatId))).values()];
}

const clickable = (admin: { id: unknown; name: string; username?: string | null }) =>
    `${userLink.html(admin.name, String(admin.id))}\n@${Escape.html(admin.username || "-")}`;

export async function showOwner(ctx: HearsContext<MyContext>) {
    const owner = (await adminsOfNamedChat(ctx))?.find((admin) => admin.status === "creator");
    if (owner) await ctx.reply(clickable(owner), { parse_mode: "HTML" });
}

export async function showModerators(ctx: HearsContext<MyContext>) {
    const moderators = (await adminsOfNamedChat(ctx))?.filter((admin) => admin.has_moder_perm);
    if (!moderators?.length) return;
    const list = moderators.map((admin) => `\n\n${clickable(admin)}`).join("");
    await ctx.reply(list, { parse_mode: "HTML" });
}

export async function logChatInfo(ctx: HearsContext<MyGroupContext>) {
    deleteMessage(ctx.api, BigInt(ctx.chat.id), ctx.msg.message_id);
    logger.info(ctx.chat);
    logger.info(await ctx.getChatMember(ctx.me.id));
}

/** `!leave <chat id> [q]`: `q` leaves without saying why. */
export async function leaveChat(ctx: HearsContext<MyContext>) {
    const [chatId, flag] = parseCmdArgs(ctx.msg.text ?? "");
    if (!chatId || Number.isNaN(parseInt(chatId))) return;

    if (flag !== "q") {
        await ctx.api
            .sendPhoto(chatId, LEAVE_PHOTO_ID, { caption: LEAVE_REASON })
            .catch(() => ctx.api.sendMessage(chatId, LEAVE_REASON).catch(() => {}));
    }
    ctx.api.leaveChat(chatId).catch(() => {});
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

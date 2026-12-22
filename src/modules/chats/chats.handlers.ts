import type { Api, ChatTypeContext, Filter } from "grammy";
import type { ChatMember, ChatMemberUpdated } from "grammy/types";
import config from "../../config";
import type { MyContext } from "../../core/context";
import { reportError } from "../../core/errors";
import { logger } from "../../core/logger";
import { isAdminMember } from "./admin-record";
import * as dbAdmin from "./admins.repository";
import { getChatAdmins, getChatAdminsApi, updateAdmins } from "./admins.service";
import { toBotPermissions } from "./bot-permissions.service";
import CACHE, { forgetChat } from "./cache";
import * as dbGroup from "./chats.repository";
import { GREETING, NEEDS_ADMIN_RIGHTS, NEEDS_DELETE_RIGHT, settingsHint } from "./chats.texts";

type IGroupContext = ChatTypeContext<MyContext, "group" | "supergroup">;

// The bot joined.

export async function onBotAdded(ctx: Filter<IGroupContext, ":new_chat_members:me">) {
    const { chat } = ctx;
    logger.info(`Joined chat ${chat.id}`);
    registerChat(ctx.api, BigInt(chat.id)).catch((e) => logger.error(e));
    // The bot may not be allowed to write here.
    await ctx.reply(GREETING).catch(() => {});
    await ctx.reply(settingsHint(ctx.me.username), { parse_mode: "Markdown" }).catch(() => {});

    // Gives whoever added the bot time to set its rights.
    setTimeout(() => {
        checkBotRights(ctx.api, chat.id, ctx.me.id).catch((e) =>
            reportError(e, chat, checkBotRights.name),
        );
    }, 10000);
}

/**
 * Loading the admin list is what stores the chat and its admins. The bot learns that it joined from a service
 * message, a change of its role or both, in any order: the list is loaded and saved once for all of them.
 */
async function registerChat(api: Api, chat_id: bigint) {
    await getChatAdmins(api, chat_id);
}

/** Tells the chat which rights the bot lacks. */
async function checkBotRights(api: Api, chat_id: number, bot_id: number) {
    const botMember = await api.getChatMember(chat_id, bot_id);

    if (botMember.status === "member") {
        api.sendMessage(chat_id, NEEDS_ADMIN_RIGHTS).catch(() => {});
    }
    if (botMember.status === "administrator" && botMember.can_delete_messages === false) {
        api.sendMessage(chat_id, NEEDS_DELETE_RIGHT).catch(() => {});
    }
}

// The bot left.

/**
 * The chat stays in the database, so that its settings apply again if the bot comes back. Its admins do not:
 * nobody may configure a chat the bot is not in, and it cannot tell who gets demoted meanwhile.
 * Telegram may report one removal twice.
 */
export async function onBotRemoved(chat_id: bigint) {
    logger.info(`Left chat ${chat_id}`);
    forgetChat(chat_id);
    await dbAdmin.removeAllOfGroup(chat_id);
    await dbAdmin.removeAdminsWithoutGroups();
}

// The bot's rights changed.

const isOut = (member: ChatMember) =>
    member.status === "left" ||
    member.status === "kicked" ||
    (member.status === "restricted" && !member.is_member);

export async function onBotRightsChanged(api: Api, update: ChatMemberUpdated) {
    const chat_id = BigInt(update.chat.id);
    // Nothing can be asked about a chat the bot is out of.
    if (isOut(update.new_chat_member)) return onBotRemoved(chat_id);

    const permissions = toBotPermissions(update.new_chat_member);
    if (isOut(update.old_chat_member)) {
        CACHE.bot.permissions.set(chat_id, permissions);
        return registerChat(api, chat_id);
    }

    const admins = await getChatAdminsApi(api, chat_id);
    if (!admins) return;
    await updateAdmins(api, admins, chat_id, update);
    CACHE.bot.permissions.set(chat_id, permissions);
}

// A member was promoted, demoted or given the ownership.

export async function onMemberChanged(api: Api, update: ChatMemberUpdated): Promise<void> {
    const isAdmin = isAdminMember(update.new_chat_member);
    if (!isAdmin && !isAdminMember(update.old_chat_member)) return;
    if (update.new_chat_member.user.is_bot) return;

    const chat_id = BigInt(update.chat.id);
    let admins = await getChatAdmins(api, chat_id);
    const known = CACHE.chat.admins.has(chat_id);
    // Another update of this chat may have changed the list during the wait. No await between this read and the write.
    if (known) admins = CACHE.chat.admins.get(chat_id);
    // A promotion must not leave one person cached as the whole list. A demotion still has to reach the database.
    if (!known && !admins.size && isAdmin) return;
    try {
        await updateAdmins(api, admins, chat_id, update);
    } finally {
        // A list that came from the database must not be kept as if Telegram had given it.
        if (!known) CACHE.chat.admins.del(chat_id);
    }
}

// The title changed.

export async function onTitleChanged(ctx: Filter<MyContext, ":new_chat_title">) {
    if (ctx.chat.type !== "group" && ctx.chat.type !== "supergroup") return;
    await dbGroup.rename(BigInt(ctx.chat.id), ctx.msg.new_chat_title);
}

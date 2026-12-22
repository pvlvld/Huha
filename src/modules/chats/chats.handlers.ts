import type { Api, ChatTypeContext, Filter } from "grammy";
import type { ChatMemberUpdated } from "grammy/types";
import config from "../../config";
import type { MyContext } from "../../core/context";
import { reportError } from "../../core/errors";
import { logger } from "../../core/logger";
import { prepareStringForMarkdown } from "../../core/prepare-string-for-markdown";
import { isAdminMember } from "./admin-record";
import {
    getChatAdmins,
    getChatAdminsApi,
    getChatOwner,
    removeFormerAdmins,
    updateAdmins,
} from "./admins.service";
import { toBotPermissions } from "./bot-permissions.service";
import CACHE, { forgetChat } from "./cache";
import * as dbGroup from "./chats.repository";
import {
    GREETING,
    leftChatReport,
    NEEDS_ADMIN_RIGHTS,
    NEEDS_DELETE_RIGHT,
    newChatReport,
    settingsHint,
} from "./chats.texts";

type IGroupContext = ChatTypeContext<MyContext, "group" | "supergroup">;

// The bot joined.

export async function onBotAdded(ctx: Filter<IGroupContext, ":new_chat_members:me">) {
    const { chat } = ctx;
    // The bot may not be allowed to write here; the chat still has to be registered and reported.
    await ctx.reply(GREETING).catch(() => {});
    await ctx.reply(settingsHint(ctx.me.username), { parse_mode: "Markdown" }).catch(() => {});
    registerChat(ctx.api, BigInt(chat.id)).catch((e) => logger.error(e));

    // Gives whoever added the bot time to set its rights.
    setTimeout(() => {
        reportNewChat(ctx.api, chat, ctx.me.id).catch((e) =>
            reportError(ctx.api, e, chat, reportNewChat.name),
        );
    }, 10000);
}

async function reportNewChat(api: Api, chat: IGroupContext["chat"], bot_id: number) {
    const botMember = await checkBotRights(api, chat.id, bot_id);
    const owner = await getChatOwner(api, BigInt(chat.id));
    await api.sendMessage(
        config.DADDY,
        prepareStringForMarkdown(newChatReport(chat, owner, botMember)),
        { parse_mode: "Markdown" },
    );
}

/** Loading the admin list is what stores a new chat. */
async function registerChat(api: Api, chat_id: bigint) {
    const admins = await getChatAdmins(api, chat_id);
    for (const admin of admins.values()) CACHE.admin.chats.del(admin.id);
    // A chat the bot has been in before may hold admins who were demoted while it was away.
    await removeFormerAdmins(chat_id);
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

    return botMember;
}

// The bot left.

export async function onBotLeft(api: Api, chat_id: bigint) {
    const admins = await getChatAdmins(api, chat_id);
    await api.sendMessage(config.DADDY, leftChatReport(chat_id, admins.values())).catch(() => {});

    // The chat stays in the database, so that its settings apply again if the bot comes back.
    forgetChat(chat_id);
}

// The bot's rights changed.

export async function onBotRightsChanged(api: Api, update: ChatMemberUpdated) {
    const chat_id = BigInt(update.chat.id);
    const { status } = update.new_chat_member;
    // Nothing can be asked about a chat the bot is out of.
    if (status === "left" || status === "kicked") return forgetChat(chat_id);
    const admins = await getChatAdminsApi(api, chat_id);
    if (!admins) return;
    await updateAdmins(api, admins, chat_id, update);
    CACHE.bot.permissions.set(chat_id, toBotPermissions(update.new_chat_member));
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

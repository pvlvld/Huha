import { Bot, type Filter, matchFilter, type Transformer } from "grammy";
import { type MyContext, type MyGroupContext } from "./types/context";
import { conversations, createConversation } from "@grammyjs/conversations";
import { ignoreOldMessages } from "./middlewares/ignoreOldMessages";
import { DADDY, IS_DEBUG } from "./consts/const";
import { getCommandRegExp } from "./helpers/getCommandRegExp";
import { logChatInfo } from "./commands/logChatInfo";
import { getUkrainianTelegramLang } from "./commands/getUaTelegramLang";
import { deleteMessage } from "./commands/deleteMessage";
import { newChatMemberHandler } from "./handlers/newChatMemberHandler";
import { textHandler } from "./handlers/textHandler";
import { responseTimeLog } from "./middlewares/responseTimeLog";
import { botPermissionHandler } from "./handlers/botPermissionHandler";
import { banUser, parseTargetId } from "./commands/banUser";
import { getChatOwner } from "./helpers/getChatOwner";
import { isFromAdmin } from "./helpers/isFromAdmin";
import { prepareStringForMarkdown } from "./helpers/prepareStringForMarkdown";
import { muteUser } from "./commands/muteUser";
import { stickerHandler } from "./handlers/stickerHandler";
import { gifHandler } from "./handlers/gifHandler";
import { userHandler } from "./handlers/userHandler";
import { adminUpdateHandler } from "./handlers/adminUpdateHandler";
import { leave } from "./commands/leave";
import { botLeaveHandler } from "./handlers/botLeaveHandler";
import { addFullNameField } from "./middlewares/addFullNameField";
import { botJoinHandler } from "./handlers/botJoinHandler";
import { trieCommand } from "./commands/trieCommand";
import menu_settings from "./UI/menus/bot/settings";
import { addGroupSettings } from "./middlewares/addGroupSettings";
import { answerCallbackQueryIfNotAnswered } from "./middlewares/answerCallbackQuery";
import { settingsAccessGuard } from "./middlewares/settingsAccessGuard";
import toggleSetting_cmd from "./commands/toggleSetting";
import settings_cmd from "./commands/settings";
import { askAndSetUserInputTtl } from "./UI/conversations/askAndSetUserInputTtl.conversation";
import { askAndSetUserInputThreshold } from "./UI/conversations/askAndSetUserInputThreshold.conversation";
import getChatOwnerClickable from "./commands/getChatOwnerClickable";
import status from "./commands/status";
import getChatAdminsClickable from "./commands/getChatAdminsClickable";
import { wipeUser } from "./commands/wipeUser";
import { updateCounter } from "./middlewares/messageCounter";
import { getUpdatesStats } from "./commands/getUpdatesStats";
import { askAndSetUserInputReply } from "./UI/conversations/askAndSetUserInputReply.conversation";
import { autoThread } from "./middlewares/autoThreads";
import { cleanGroups } from "./commands/cleanGroups";
import { autoRetry } from "@grammyjs/auto-retry";
import ping from "./commands/ping";
import setLocaleBotName from "./commands/setLocaleBotName";
import askAndSetUserInputMediaRestrictionTime from "./UI/conversations/askAndSetUserInputMediaRestrictionTime";
import askAndSetUserInputRuRestrictionTime from "./UI/conversations/askAndSetUserInputRuRestrictionTime";
import ruRemove from "./commands/ruRemove";
import joinRequestHandler from "./handlers/joinRequestHandler";
import settings_button from "./UI/menus/bot/settings-button";
import botUpdateHandler from "./handlers/botUpdateHandler";
import { banStickers } from "./commands/banStickers";
import { react } from "./commands/react";
import { echo } from "./commands/echo";
import { getUserLang_cmd } from "./commands/getUserLang";
import { getId_cmd } from "./commands/getId";
import { adv_set_command } from "./commands/adv";
import reply_moderation_menu from "./UI/menus/bot/reply-moderation";
import { fixChannelID } from "./middlewares/fixChannelID";
import { textToMarkdown } from "./commands/toMarkdown";
import { ukrainianFromEnglishKeyboard } from "./helpers/ukrainianFromEnglishKeyboard";
import getUserNameLink from "./utils/getUsernameLink";
import Escape from "./utils/escape";
import { chatTitleUpdateHandler } from "./handlers/chatTitleUpdateHandler";
import askAndSetChatSlowMode from "./UI/conversations/askAndSetChatSlowMode";
import cfg from "./cfg";

if (!process.env.BOT_TOKEN) throw new Error("Token required");

const bot = new Bot<MyContext>(process.env.BOT_TOKEN);

const autoRetryTransformer = autoRetry({
    maxDelaySeconds: 60,
    maxRetryAttempts: 3,
});

const retrySomeMethods: Transformer = async (prev, method, payload, signal) => {
    if (
        ["getChat", "getChatMemberCount", "deleteMessage", "answerCallbackQuery"].includes(method)
    ) {
        return autoRetryTransformer(prev, method, payload, signal);
    }

    return prev(method, payload, signal);
};

bot.use(ignoreOldMessages);
// PLUGINS
// Install the conversations plugin.
// Contexts inside a conversation are built anew: they get neither the middleware nor the transformers of the bot.
bot.use(
    conversations<MyContext, MyContext>({
        plugins: [
            addFullNameField,
            (ctx, next) => {
                ctx.api.config.use(retrySomeMethods);
                return next();
            },
        ],
    }),
);
// A command or a button press abandons an unanswered question, otherwise the waiting conversation swallows it.
bot.chatType("private").use(async (ctx, next) => {
    const entity = ctx.message?.entities?.[0];
    const isCommand = entity?.type === "bot_command" && entity.offset === 0;
    if (isCommand || ctx.callbackQuery) await ctx.conversation.exitAll();
    await next();
});
bot.use(createConversation(askAndSetUserInputReply));
bot.use(createConversation(askAndSetUserInputTtl));
bot.use(createConversation(askAndSetUserInputThreshold));
bot.use(createConversation(askAndSetUserInputMediaRestrictionTime));
bot.use(createConversation(askAndSetUserInputRuRestrictionTime));
bot.use(createConversation(askAndSetChatSlowMode));

// API TRANSFORMERS

bot.api.config.use(retrySomeMethods);

// Posts of the linked channel are left alone. `ctx.msg` would also match buttons under such a post.
bot.filter(
    (ctx) => !!(ctx.message ?? ctx.editedMessage)?.is_automatic_forward,
    () => {},
);

// MIDDLEWARES
if (IS_DEBUG()) {
    bot.use(responseTimeLog);
}

bot.use(addGroupSettings);
bot.use(answerCallbackQueryIfNotAnswered);
bot.use(settingsAccessGuard);
bot.use(menu_settings);
bot.use(settings_button);
bot.chatType(["group", "supergroup"]).use(reply_moderation_menu);
bot.use(updateCounter);
bot.use(autoThread());
bot.use(fixChannelID);
bot.use(addFullNameField);

bot.on(":new_chat_title", chatTitleUpdateHandler);

// COMMANDS
// A command that the sender may not use has to reach the moderation handlers, so check the rights with
// `.filter()`: it passes the update on. A check inside the handler swallows the message.
const isOwner = (ctx: MyContext) => ctx.from?.id === DADDY;
// Admins may use !ban, !unban and !mute only in this one chat.
const isModerationChat = (ctx: MyGroupContext) => ctx.chat.id === cfg.PRIVILEGED_CHAT_ID;
const mayBan = async (ctx: MyGroupContext) =>
    (isModerationChat(ctx) || isOwner(ctx)) && (await isFromAdmin(ctx));
const mayMute = async (ctx: MyGroupContext) => isModerationChat(ctx) && (await isFromAdmin(ctx));

// Anything written after a command is an ordinary message too, so in groups it goes on to moderation.
const hasExtraText = (ctx: MyContext) =>
    !/^\/\w+(@\w+)?\s*$/.test(ctx.msg?.text ?? ctx.msg?.caption ?? "");

bot.command(["settings", "start"], async (ctx, next) => {
    await settings_cmd(ctx);
    if (ctx.chat.type !== "private" && hasExtraText(ctx)) await next();
});

bot.chatType(["group", "supergroup"])
    .command("ru_remove")
    .filter(isFromAdmin, async (ctx) => {
        if (matchFilter(":text")) ruRemove(ctx);
    });

bot.hears(getCommandRegExp("updates")).filter(isOwner, async (ctx) => getUpdatesStats(ctx));

bot.hears(getCommandRegExp("leave")).filter(isOwner, async (ctx) => {
    leave(ctx);
});

bot.hears(/^((,|<)kz(nm)?|cerf|kur+wa)$/i, (ctx) => {
    if (ctx.msg.reply_to_message?.from) {
        const text = ctx.msg.reply_to_message.text || ctx.msg.reply_to_message.caption;
        if (!text) return;
        ctx.reply(
            `${getUserNameLink.html(
                ctx.msg.reply_to_message.from.first_name,
                ctx.msg.reply_to_message.from?.username,
                ctx.msg.reply_to_message.from.id,
            )} намагався сказати:\n"${Escape.html(ukrainianFromEnglishKeyboard(text))}"`,
            {
                parse_mode: "HTML",
                reply_parameters: {
                    message_id: ctx.msg.reply_to_message.message_id,
                },
                disable_notification: true,
                link_preview_options: {
                    is_disabled: true,
                },
            },
        );
    }
});

bot.hears(getCommandRegExp("rs")).filter(isOwner, async (ctx) => {
    banStickers(ctx);
});

bot.hears(getCommandRegExp("setLocaleBotName")).filter(isOwner, (ctx) => {
    if (matchFilter(":text")(ctx)) setLocaleBotName(ctx);
});

// SERVICE COMMANDS
// Registered before `pm` and `gm`: the group handlers below do not pass a message on.
bot.filter((ctx) => ctx.from?.id == DADDY).hears(
    getCommandRegExp("id"),
    //@ts-expect-error
    async (ctx) => await getId_cmd(ctx),
);

const pm = bot.chatType("private");
const gm = bot.chatType(["group", "supergroup"]);

pm.hears(/^\/md/, async (ctx) => {
    textToMarkdown(ctx);
});

gm.hears(getCommandRegExp("wipe")).filter(isOwner, async (ctx) => wipeUser(ctx));

gm.hears(getCommandRegExp("owner")).filter(isOwner, async (ctx) => {
    getChatOwnerClickable(ctx);
});

gm.hears(getCommandRegExp("admins")).filter(isOwner, async (ctx) => {
    getChatAdminsClickable(ctx);
});

gm.hears(getCommandRegExp("chat_info")).filter(isOwner, async (ctx) => logChatInfo(ctx));

gm.command("uatg", async (ctx, next) => {
    const extra = hasExtraText(ctx);
    // With extra text, whether the message stays is up to moderation.
    await getUkrainianTelegramLang(ctx, !extra);
    if (extra) await next();
});

gm.hears(getCommandRegExp("del")).filter(isOwner, async (ctx) => {
    deleteMessage(ctx);
});

gm.hears(getCommandRegExp("clean_groups")).filter(isOwner, async (ctx) => {
    cleanGroups(ctx);
});

gm.hears(getCommandRegExp("ban")).filter(mayBan, async (ctx) => {
    await banUser(ctx);
    ctx.deleteMessage();
});

gm.hears(getCommandRegExp("unban")).filter(mayBan, async (ctx) => {
    const targetId = parseTargetId((ctx.msg.text ?? ctx.msg.caption)!, ctx.msg);
    if (!targetId) return;
    // Without `only_if_banned` Telegram removes a member who is not banned.
    const unban =
        targetId < 0
            ? ctx.unbanChatSenderChat(targetId)
            : ctx.unbanChatMember(targetId, { only_if_banned: true });
    unban.catch((e) => {});
    ctx.deleteMessage();
});

gm.hears(getCommandRegExp("mute")).filter(mayMute, async (ctx) => {
    await muteUser(ctx);
    ctx.deleteMessage();
});

gm.hears(/^!мова$/i, async (ctx) => await getUserLang_cmd(ctx));

gm.hears(getCommandRegExp("status")).filter(isOwner, async (ctx) => status(ctx));

gm.hears(getCommandRegExp("toggle")).filter(isOwner, async (ctx) => {
    toggleSetting_cmd(ctx);
});

gm.hears(getCommandRegExp("ping")).filter(isOwner, async (ctx) => ping(ctx));

gm.hears(/^!hadv/).filter(isOwner, async (ctx) => adv_set_command(ctx));

gm.hears(getCommandRegExp("t")).filter(isOwner, async (ctx) => trieCommand(ctx));

//@ts-expect-error
gm.hears(/^!r /).filter(isOwner, async (ctx) => react(ctx));

gm.hears(/^!e /).filter(isOwner, async (ctx) => echo(ctx));

gm.hears(getCommandRegExp("hforward")).filter(isOwner, async (ctx) => {
    if (!ctx.msg.reply_to_message) {
        return ctx.reply("Reply to a message to forward it.");
    }
    const text_parts = (ctx.msg?.text ?? ctx.msg?.caption)!.split(" ");
    text_parts.shift(); // remove !hforward
    const targetChatId = text_parts[0];
    if (!targetChatId) {
        return ctx.reply("Usage: !hforward <chat_id>");
    }
    try {
        await ctx.api.forwardMessage(
            targetChatId,
            ctx.chat.id,
            ctx.msg.reply_to_message.message_id,
        );
    } catch (e) {
        await ctx.reply(`Forward failed: ${(e as Error).message}`);
    }
});

// HANDLERS

gm.on(":left_chat_member:me", async (ctx) => {
    botLeaveHandler(BigInt(ctx.chat.id));
});

gm.on("my_chat_member", (ctx) => {
    botUpdateHandler(ctx.myChatMember);
});

gm.on("chat_join_request", async (ctx) => {
    joinRequestHandler(ctx);
});

gm.on(":new_chat_members:me", async (ctx) => {
    //@ts-expect-error // temp, grammy bug
    if (ctx.chatMember?.new_chat_member.status === "left") return;
    // The bot may not be allowed to write here; the chat still has to be registered and reported.
    await ctx.reply("Слава Україні!").catch(() => {});
    await ctx
        .reply(
            `За замовчуванням адміністратори чату ігноруються, змінити це та інші налаштування можна в [діалозі з ботом.](tg://resolve?domain=${ctx.me.username})`,
            { parse_mode: "Markdown" },
        )
        .catch(() => {});
    botJoinHandler(ctx.chat);

    setTimeout(async () => {
        const BOT_INFO = await botPermissionHandler(ctx.chat);
        const CHAT_OWNER = await getChatOwner(BigInt(ctx.chat.id));

        bot.api.sendMessage(
            DADDY,
            prepareStringForMarkdown(
                `
        New Chat:

        Title: ${ctx.chat.title}
        @${(ctx.chat.type !== "group" && ctx.chat.username) || "-"}
        ID: ${ctx.chat.id}


        Owner:
        Name: ${CHAT_OWNER ? `[${CHAT_OWNER.name}](tg://user?id=${CHAT_OWNER.id})` : "-"}
        Tag: @${CHAT_OWNER?.username || "-"}
      
      Status: ${BOT_INFO.status || "-"}
      Can delMsg: ${BOT_INFO.status == "administrator" ? BOT_INFO.can_delete_messages : "-"}`,
            ),
            {
                parse_mode: "Markdown",
            },
        );
    }, 10000);
});

gm.on("chat_member", async (ctx) => adminUpdateHandler(ctx.chatMember));

gm.on("message:new_chat_members", async (ctx) => newChatMemberHandler(ctx));

gm.on(["::url", "edited_message::url"], async (ctx, next) => {
    if ((ctx.msg?.text || ctx.msg.caption)?.includes("opensea.io/collection/trumpbased/overview")) {
        ctx.deleteMessage().catch((e) => {});
        return;
    }
    await next();
});

gm.on([":text", "edited_message:text", ":caption", "edited_message:caption"], async (ctx) => {
    // A captioned GIF never reaches the ":animation" handler below.
    if (ctx.msg?.animation && (await gifHandler(ctx as Filter<typeof ctx, ":animation">))) return;
    //@ts-expect-error
    if (await textHandler(ctx)) return;
    userHandler(ctx);
});

gm.on(":sticker", async (ctx) => {
    if (await stickerHandler(ctx)) return;
    await userHandler(ctx);
});

gm.on(":animation", async (ctx) => {
    if (await gifHandler(ctx)) return;
    await userHandler(ctx);
});

gm.on("message", async (ctx) => {
    await userHandler(ctx);
});

export { bot };

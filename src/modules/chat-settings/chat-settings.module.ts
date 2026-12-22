import { createConversation } from "@grammyjs/conversations";
import { type Api, Composer, matchFilter } from "grammy";
import { bangCommands, hasExtraText } from "../../core/commands";
import type { MyContext, MyGroupContext } from "../../core/context";
import { answerCallbackQueryIfNotAnswered } from "../../core/middlewares/answerCallbackQuery";
import { isOwner } from "../../core/permissions";
import { isFromAdmin } from "../chats";
import { addGroupSettings } from "./addGroupSettings";
import menu_settings from "./menus/settings";
import settings_button from "./menus/settings-button";
import askAndSetChatSlowMode from "./questions/askAndSetChatSlowMode";
import askAndSetUserInputMediaRestrictionTime from "./questions/askAndSetUserInputMediaRestrictionTime";
import { askAndSetUserInputReply } from "./questions/askAndSetUserInputReply.conversation";
import askAndSetUserInputRuRestrictionTime from "./questions/askAndSetUserInputRuRestrictionTime";
import { askAndSetUserInputThreshold } from "./questions/askAndSetUserInputThreshold.conversation";
import { askAndSetUserInputTtl } from "./questions/askAndSetUserInputTtl.conversation";
import { chatSettingsForChats } from "./chatSettings";
import ruRemove from "./ruRemove";
import settings_cmd from "./settings";
import { settingsAccessGuard } from "./settingsAccessGuard";
import toggleSetting_cmd from "./toggleSetting";

export function createChatSettingsModule({ api }: { api: Api }) {
    /** The conversations that ask for a setting's value. Needs the conversations plugin in front. */
    const questions = new Composer<MyContext>();
    // A command or a button press abandons an unanswered question, otherwise the waiting conversation swallows it.
    questions.chatType("private").use(async (ctx, next) => {
        const entity = ctx.message?.entities?.[0];
        const isCommand = entity?.type === "bot_command" && entity.offset === 0;
        if (isCommand || ctx.callbackQuery) await ctx.conversation.exitAll();
        await next();
    });
    questions.use(createConversation(askAndSetUserInputReply(api)));
    questions.use(createConversation(askAndSetUserInputTtl(api)));
    questions.use(createConversation(askAndSetUserInputThreshold(api)));
    questions.use(createConversation(askAndSetUserInputMediaRestrictionTime(api)));
    questions.use(createConversation(askAndSetUserInputRuRestrictionTime(api)));
    questions.use(createConversation(askAndSetChatSlowMode(api)));

    /** Gives a group update its settings, then the settings menus. */
    const menus = new Composer<MyContext>();
    menus.use(addGroupSettings);
    menus.use(answerCallbackQueryIfNotAnswered);
    menus.use(settingsAccessGuard);
    menus.use(menu_settings);
    menus.use(settings_button);

    const commands = new Composer<MyContext>();
    // A command that the sender may not use has to reach the moderation handlers, so check the rights with
    // `.filter()`: it passes the update on. A check inside the handler swallows the message.
    commands.command(["settings", "start"], async (ctx, next) => {
        await settings_cmd(ctx);
        if (ctx.chat.type !== "private" && hasExtraText(ctx)) await next();
    });

    commands
        .chatType(["group", "supergroup"])
        .command("ru_remove")
        .filter(isFromAdmin, async (ctx) => {
            if (matchFilter(":text")) ruRemove(ctx);
        });

    commands
        .chatType(["group", "supergroup"])
        .use(
            bangCommands<MyGroupContext>(isOwner, { toggle: (ctx) => void toggleSetting_cmd(ctx) }),
        );

    return { questions, menus, commands, forChats: chatSettingsForChats };
}

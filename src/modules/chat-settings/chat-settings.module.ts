import { type Api, Composer } from "grammy";
import { bangCommands, hasExtraText } from "../../core/commands";
import type { MyContext, MyGroupContext } from "../../core/context";
import { answerCallbackQueryIfNotAnswered } from "../../core/middlewares/answer-callback-query";
import { canModerate, isFromChatOwner } from "../chats";
import {
    addGroupSettings,
    showSettings,
    switchRuRemove,
    toggleAnySetting,
} from "./chat-settings.handlers";
import { createQuestions } from "./chat-settings.questions";
import { chatSettingsForChats } from "./chat-settings.service";
import { settingsMenu } from "./menu";

export function createChatSettingsModule({ api }: { api: Api }) {
    /** The conversations that ask for a setting's value. Needs the conversations plugin in front. */
    const questions = new Composer<MyContext>();
    // A command or a button press abandons an unanswered question, otherwise the waiting conversation swallows it.
    questions.use(async (ctx, next) => {
        const entity = ctx.message?.entities?.[0];
        // A text for warnings may start with a "/word" too. The commands answered here have no text after them,
        // except the links to the settings.
        const isCommand =
            entity?.type === "bot_command" &&
            entity.offset === 0 &&
            (!hasExtraText(ctx) || /^\/(?:start|settings)\b/.test(ctx.txt ?? ""));
        if (isCommand || ctx.callbackQuery) await ctx.conversation.exitAll();
        await next();
    });
    questions.use(...createQuestions(api));

    /** Gives a group update its settings, then the settings menu. */
    const menus = new Composer<MyContext>();
    menus.use(addGroupSettings);
    menus.use(answerCallbackQueryIfNotAnswered);
    menus.use(settingsMenu);

    const commands = new Composer<MyContext>();
    // A command that the sender may not use has to reach the moderation handlers, so check the rights with
    // `.filter()`: it passes the update on. A check inside the handler swallows the message.
    commands.command(["settings", "start"], async (ctx, next) => {
        await showSettings(ctx);
        if (ctx.chat.type !== "private" && hasExtraText(ctx)) await next();
    });

    commands
        .chatType(["group", "supergroup"])
        .command("ru_remove")
        .filter(canModerate, switchRuRemove);

    commands
        .chatType(["group", "supergroup"])
        .use(bangCommands<MyGroupContext>(isFromChatOwner, { toggle: toggleAnySetting }));

    return { questions, menus, commands, forChats: chatSettingsForChats };
}

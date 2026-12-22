import { conversations } from "@grammyjs/conversations";
import config from "./config";
import { asBotContext, type MyContext } from "./core/context";
import { handleBotError } from "./core/errors";
import { addFullNameField } from "./core/middlewares/add-full-name-field";
import { autoThread } from "./core/middlewares/auto-thread";
import { fixChannelID } from "./core/middlewares/fix-channel-id";
import { ignoreOldMessages } from "./core/middlewares/ignore-old-messages";
import { responseTimeLog } from "./core/middlewares/response-time-log";
import { createBot, retrySomeMethods } from "./infra/telegram";
import { createChatSettingsModule } from "./modules/chat-settings";
import { connectChatSettings, createChatsModule } from "./modules/chats";
import { createExtrasModule, createTextReactions } from "./modules/extras";
import { createJoinRequestsModule } from "./modules/join-requests";
import { createModerationModule } from "./modules/moderation";
import { createOwnerToolsModule } from "./modules/owner-tools";
import { createStatsModule } from "./modules/stats";

export interface IAppDeps {
    token: string;
}

/** Builds the bot and wires everything to it. The order of the routes matters. */
export function createApp({ token }: IAppDeps) {
    const bot = createBot<MyContext>(token);
    bot.catch(handleBotError);

    const chats = createChatsModule();
    const chatSettings = createChatSettingsModule({ api: bot.api });
    // Chats lies under the settings, yet has to read and forget them.
    connectChatSettings(chatSettings.forChats);
    const moderation = createModerationModule({ textReactions: createTextReactions() });
    const stats = createStatsModule();

    bot.use(ignoreOldMessages);
    // PLUGINS
    // Install the conversations plugin.
    // Contexts inside a conversation are built anew: they get neither the middleware nor the transformers of the bot.
    // All questions are asked in private: group messages must not pay for them.
    const privateChats = bot.chatType("private");
    privateChats.use(
        conversations<MyContext, MyContext>({
            plugins: [
                asBotContext,
                addFullNameField,
                (ctx, next) => {
                    ctx.api.config.use(retrySomeMethods);
                    return next();
                },
            ],
        }),
    );
    privateChats.use(chatSettings.questions);

    // Posts of the linked channel are left alone. `ctx.msg` would also match buttons under such a post.
    bot.filter(
        (ctx) => !!(ctx.message ?? ctx.editedMessage)?.is_automatic_forward,
        () => {},
    );

    // MIDDLEWARES
    if (config.DEBUG) {
        bot.use(responseTimeLog);
    }

    bot.use(chatSettings.menus);
    bot.use(moderation.menus);
    bot.use(stats.counter);
    bot.use(autoThread());
    bot.use(fixChannelID);
    bot.use(addFullNameField);
    bot.use(chats.titles);

    // COMMANDS, all of them before the group handlers below: those do not pass a message on.
    bot.use(chatSettings.commands);
    bot.use(stats.commands);
    bot.use(createOwnerToolsModule());
    bot.use(createExtrasModule());
    bot.use(moderation.commands);

    // HANDLERS
    bot.use(chats.membership);
    bot.use(createJoinRequestsModule());
    bot.use(moderation.messages);

    return bot;
}

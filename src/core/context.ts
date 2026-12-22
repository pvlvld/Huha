import type { User, Chat } from "@grammyjs/types";
import { Context, type ChatTypeContext, type Filter, type NextFunction } from "grammy";
import type { Conversation, ConversationFlavor } from "@grammyjs/conversations";
import type { ChatSettings } from "../modules/chat-settings/settings.types";
import { getMessageText } from "./messageText";

export class BotContext extends Context {
    /** See `getMessageText`. grammY v2 has the same getter for text and caption only. */
    get txt(): string | undefined {
        return getMessageText(this.msg);
    }
}

/** For conversations: the plugin builds plain grammY contexts, so they are turned into ours. */
export function asBotContext(ctx: Context, next: NextFunction) {
    Object.setPrototypeOf(ctx, BotContext.prototype);
    return next();
}

export type MyUser = User & {
    full_name: string;
};

type MyGroupChat = Chat.GroupChat & {
    settings: ChatSettings;
};

type MySupergroupChat = Chat.SupergroupChat & {
    settings: ChatSettings;
};

export type MyChat = Chat.PrivateChat | Chat.ChannelChat | MyGroupChat | MySupergroupChat;

export type MyContext = ConversationFlavor<BotContext> & {
    get from(): MyUser | undefined;
    get chat(): MyChat | undefined;
};

export type MyGroupContext = ChatTypeContext<MyContext, "group" | "supergroup">;

export type GroupTextContext = Filter<MyGroupContext, ":text" | "edited_message:text" | ":caption">;

export type MyConversation = Conversation<MyContext, MyContext>;

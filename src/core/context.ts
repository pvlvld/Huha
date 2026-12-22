import type { User, Chat } from "@grammyjs/types";
import { Context, type ChatTypeContext, type Filter, type NextFunction } from "grammy";
import type { Conversation, ConversationFlavor } from "@grammyjs/conversations";
import { getMessageText } from "./message-text";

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

type IUserWithFullName = User & {
    full_name: string;
};

/** The settings of a group. Only what `chats` reads is named here, chat-settings declares the rest. */
export interface IChatSettings {
    readonly ignore_roles: boolean;
}

type MyGroupChat = Chat.GroupChat & {
    settings: IChatSettings;
};

type MySupergroupChat = Chat.SupergroupChat & {
    settings: IChatSettings;
};

type MyChat = Chat.PrivateChat | Chat.ChannelChat | MyGroupChat | MySupergroupChat;

export type MyContext = ConversationFlavor<BotContext> & {
    get from(): IUserWithFullName | undefined;
    get chat(): MyChat | undefined;
};

export type MyGroupContext = ChatTypeContext<MyContext, "group" | "supergroup">;

export type GroupTextContext = Filter<MyGroupContext, ":text" | "edited_message:text" | ":caption">;

export type MyConversation = Conversation<MyContext, MyContext>;

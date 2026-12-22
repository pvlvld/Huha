import { Bot } from "grammy";
import { DEFAULT_CHAT_SETTINGS } from "../modules/chat-settings/defaultChatSettings";
import { ChatMemberAdministrator, ChatMemberOwner } from "@grammyjs/types";

export type Admin = ChatMemberOwner | ChatMemberAdministrator;

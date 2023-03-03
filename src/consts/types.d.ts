import { Bot } from 'grammy';
import { DEFAULT_CHAT_SETTINGS } from './defaultChatSettings';
import { ChatMemberAdministrator, ChatMemberOwner } from '@grammyjs/types';

export interface MyBot extends Bot {
  daddy: number;
}

export type ChatSettings = typeof DEFAULT_CHAT_SETTINGS;

export type Admin = ChatMemberOwner | ChatMemberAdministrator;

export type Admins = Admin[];

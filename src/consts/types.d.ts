import { Bot } from 'grammy';
import { DEFAULT_CHAT_SETTINGS } from './defaultChatSettings';
import { ChatMemberAdministrator, ChatMemberOwner } from '@grammyjs/types';

export type Admin = ChatMemberOwner | ChatMemberAdministrator;

export type Admins = Admin[];

import { Bot } from 'grammy';
import { DEFAULT_CHAT_SETTINGS } from './defaultChatSettings';

export interface MyBot extends Bot {
  daddy: number;
}

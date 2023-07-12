import type { Message, User, Chat } from '@grammyjs/types';
import type { Bot, ChatTypeContext, Filter } from 'grammy';
import type { Context } from 'grammy';
import { DADDY } from '../consts/const';
import { ChatSettings } from './settings';

import {
  type Conversation,
  type ConversationFlavor,
  conversations,
  createConversation,
} from '@grammyjs/conversations';

export interface MyBot extends Bot {
  daddy: number;
}

export type MyUser = User & {
  full_name: string;
};

export type MyChat = Chat & {
  settings: ChatSettings | undefined;
};

//TODO: fix hardcoded id
export type MyContext = Context &
  ConversationFlavor & {
    readonly daddy: DADDY;
    get from(): MyUser | undefined;
    get chat(): MyChat | undefined;
  };

export type GroupTextContext = Filter<
  ChatTypeContext<MyContext, 'group' | 'supergroup'>,
  ':text' | 'edited_message:text' | ':caption'
>;

export type MyConversation = Conversation<MyContext>;

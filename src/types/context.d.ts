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

type MyGroupChat = Chat.GroupChat & {
  settings: ChatSettings;
};

type MySupergroupChat = Chat.SupergroupChat & {
  settings: ChatSettings;
};

export type MyChat =
  | Chat.PrivateChat
  | Chat.ChannelChat
  | MyGroupChat
  | MySupergroupChat;

//TODO: fix hardcoded id
export type MyContext = Context &
  ConversationFlavor & {
    readonly daddy: DADDY;
    get from(): MyUser | undefined;
    get chat(): MyChat | undefined;
  };

export type MyGroupContext = ChatTypeContext<MyContext, 'group' | 'supergroup'>;

export type GroupTextContext = Filter<
  MyGroupContext,
  ':text' | 'edited_message:text' | ':caption'
>;

export type MyConversation = Conversation<MyContext>;

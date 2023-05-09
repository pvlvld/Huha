import type { Message, User, Chat } from '@grammyjs/types';
import type { Bot, ChatTypeContext, Filter } from 'grammy';
import type { Context } from 'grammy';
import { DADDY } from '../consts/const';
import { ChatSettings } from './settings';

export interface MyBot extends Bot {
  daddy: number;
}

type MyUser = User & {
  full_name: string;
};

type MyChat = Chat & {
  settings: ChatSettings | undefined;
};

//TODO: fix hardcoded id
export type MyContext = Context & {
  readonly daddy: DADDY;
  get from(): MyUser | undefined;
};

export type GroupTextContext = Filter<
  ChatTypeContext<
    MyContext & { get chat(): MyChat | undefined },
    'group' | 'supergroup'
  >,
  ':text' | 'edited_message:text' | ':caption'
>;

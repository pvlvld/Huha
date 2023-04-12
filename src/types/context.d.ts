import type { Message, User } from '@grammyjs/types';
import type { Bot, ChatTypeContext, Filter } from 'grammy';
import type { Context } from 'grammy';
import { DADDY } from '../consts/const';

export interface MyBot extends Bot {
  daddy: number;
}

type MyUser = User & {
  full_name: string;
};

//TODO: fix hardcoded id
export type MyContext = Context & {
  readonly daddy: DADDY;
  get from(): MyUser | undefined;
};

export type GroupTextContext = Filter<
  ChatTypeContext<MyContext, 'group' | 'supergroup'>,
  ':text' | 'edited_message:text' | ':caption'
>;

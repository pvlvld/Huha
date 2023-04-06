import type { User } from '@grammyjs/types';
import type { Bot } from 'grammy';
import type { Context } from 'grammy';
import { DADDY } from '../consts/const';

export interface MyBot extends Bot {
  daddy: number;
}

interface MyUser extends User {
  full_name: string;
}

//TODO: fix hardcoded id
export interface MyContext extends Context {
  readonly daddy: 100000000;
  get from(): MyUser | undefined;
}

export type GroupTextContext = Filter<
  ChatTypeContext<MyContext, 'group' | 'supergroup'>,
  ':text' | 'edited_message:text' | ':caption'
>;

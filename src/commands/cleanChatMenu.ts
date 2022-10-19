import { Context, Keyboard } from 'grammy';
import { ReplyKeyboardRemove } from '@grammyjs/types';
import { isFromAdmin } from '../helpers/isFromAdmin';

const RemoveKeyboard: ReplyKeyboardRemove = { remove_keyboard: true };
const test = new Keyboard().text('test');

export async function removeChatKeyboard(ctx: Context) {
  if (!ctx.msg || !ctx.chat || !ctx.from) return;
  if (await !isFromAdmin(ctx.msg, ctx.chat, ctx.from)) return;
  ctx.reply('removed', { reply_markup: RemoveKeyboard });
}

export async function setChatKeyboard(ctx: Context) {
  if (!ctx.msg || !ctx.chat || !ctx.from) return;
  if (await !isFromAdmin(ctx.msg, ctx.chat, ctx.from)) return;
  ctx.reply('placed', { reply_markup: test });
}

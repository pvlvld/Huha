import { Context, Keyboard } from 'grammy';
import { ReplyKeyboardRemove } from '@grammyjs/types';
import { isFromAdmin } from '../helpers/isFromAdmin';
import { deleteMessage } from '../helpers/deleteMessage';

const RemoveKeyboard: ReplyKeyboardRemove = { remove_keyboard: true };
const test = new Keyboard().text('ПРИБРАТИ КЛЯТУ КНОПКУ');

export async function removeChatKeyboard(ctx: Context) {
  if (!ctx.msg || !ctx.chat || !ctx.from) return;
  ctx.deleteMessage();
  const reply = await ctx.reply('Готово!', { reply_markup: RemoveKeyboard });
  deleteMessage(reply.chat.id, reply.message_id);
}

export async function setChatKeyboard(ctx: Context) {
  if (!ctx.msg || !ctx.chat || !ctx.from) return;
  if (await !isFromAdmin(ctx.msg, ctx.chat, ctx.from)) return;
  ctx.deleteMessage();
  const reply = await ctx.reply('Готово!', { reply_markup: test });
  deleteMessage(reply.chat.id, reply.message_id);
}

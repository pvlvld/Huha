import { Context } from 'grammy';
import { bot } from '../bot';
import { errorHandler } from '../handlers/errorHandler';
import { isFromAdmin } from '../helpers/isFromAdmin';
import { sendMessage } from '../helpers/sendMessage';

// TODO:
// - possibility to temporary ban user
// - receive only needs for work data
// - check bot ban permissions

export async function banUser(ctx: Context) {
  if (!ctx.from?.id || !ctx.msg || !ctx.msg.text || !ctx.chat) return;
  if (!(await isFromAdmin(ctx.msg, ctx.chat, ctx.from))) return; // it may use 'from_id' in future
  const from_id = ctx.from.id;
  const chat_id = ctx.chat.id;
  const command = ctx.msg.text;
  const target_id = parseTargetId(command);
  if (!target_id) {
    await sendMessage(
      ctx.msg,
      ctx.chat,
      `Не вдалося розпізнати ID.\nКоманда повинна мати формат: !b 123456..\nОтримати ID можна через бота:\n@Get_Channel_User_Telegram_ID_Bot`
    );
    return;
  }
  bot.api.banChatMember(chat_id, target_id).catch((error) => {
    errorHandler(error);
    sendMessage(
      //@ts-expect-error
      ctx.msg,
      ctx.chat,
      `Не вдалося заблокувати вказаний ID.\nОтримати ID можна через бота:\n@Get_Channel_User_Telegram_ID_Bot`
    );
  });
}

function parseTargetId(command: string): number | undefined {
  const cmd_elements: any[] = command.split(' ', 2);
  return !isNaN(cmd_elements[1]) ? Number(cmd_elements[1]) : undefined;
}

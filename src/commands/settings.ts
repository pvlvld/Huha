import { DADDY } from '../consts/const';
import * as chatSettings from '../helpers/chatSettings';
import { MyContext } from '../types/context';

export async function toggleSetting(ctx: MyContext) {
  if (ctx.from?.id !== DADDY || !ctx.msg?.text) return;

  const args = parseCmdArgs(ctx.msg.text);
  if (args.length < 2) return;

  const chatId = args[0];
  const setting = args[1];

  if (!chatSettings.isBooleanKey(setting)) return;

  const chat = await ctx.api.getChat(chatId).catch((e) => {});
  if (!chat) return;

  const status = await chatSettings.toggleSetting(chat, setting);
  ctx.reply(`Toggled ${setting} to ${status}`);
}

function parseCmdArgs(command: string): any[] {
  return command.split(/\s+/).slice(1);
}

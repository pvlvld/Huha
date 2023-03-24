import type { Context } from 'grammy';
import { bot } from '../bot';

export async function leave(ctx: Context) {
  if (ctx.from?.id !== bot.daddy || !ctx.msg?.text) return;
  const target = parseTargetId(ctx.msg.text);
  if (!target) return;
  ctx.api.leaveChat(target);
}

function parseTargetId(command: string): number | undefined {
  const cmd_elements: any[] = command.split(/\s+/, 2);
  if (!isNaN(cmd_elements[1])) return Number(cmd_elements[1]);

  return undefined;
}

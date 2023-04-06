import { DADDY } from '../consts/const';
import { MyContext } from '../types/context';

export async function leave(ctx: MyContext) {
  if (ctx.from?.id !== DADDY || !ctx.msg?.text) return;
  const target = parseTargetId(ctx.msg.text);
  if (!target) return;
  ctx.api.leaveChat(target);
}

function parseTargetId(command: string): number | undefined {
  const cmd_elements: any[] = command.split(/\s+/, 2);
  if (!isNaN(cmd_elements[1])) return Number(cmd_elements[1]);

  return undefined;
}

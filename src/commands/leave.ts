import { DADDY } from '../consts/const';
import { MyContext } from '../types/context';

export async function leave(ctx: MyContext) {
  if (ctx.from?.id !== DADDY) return;
  if (!ctx.msg?.text) return;

  const target = parseTargetId(ctx.msg.text);
  if (!target) return;
  ctx.api.leaveChat(target);
}

function parseTargetId(command: string): number | undefined {
  const cmd_elements: any[] = command.split(/\s+/, 2);
  const id = cmd_elements[1];
  if (!isNaN(id)) return id[0] === '-' ? Number(id) : Number('-' + id);

  return undefined;
}

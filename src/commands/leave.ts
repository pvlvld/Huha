import type { MyContext } from '../types/context';
import { bot } from '../bot';
import { DADDY } from '../consts/const';

export async function leave(ctx: MyContext) {
  if (ctx.from?.id !== DADDY) return;
  if (!ctx.msg?.text) return;

  const target = parseTargetId(ctx.msg.text);
  if (!target) return;

  await bot.api
    .sendPhoto(
      target,
      'AgACAgIAAxkBAAIEM2TNvLEnY0ug9kSzWkfdblyBJ8qSAAJcyzEbcdVxSjL1AkiIh9rXAQADAgADeAADLwQ',
      {
        caption: 'В чаті занадто низький рівень русофобії',
      }
    )
    .catch(() => {});

  ctx.api.leaveChat(target).catch((err) => {});
}

function parseTargetId(command: string): number | undefined {
  const cmd_elements: any[] = command.split(/\s+/, 2);
  const id = cmd_elements[1];
  if (!isNaN(id)) return id[0] === '-' ? Number(id) : Number('-' + id);

  return undefined;
}

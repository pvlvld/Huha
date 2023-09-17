import { DADDY } from '../consts/const';
import { updates } from '../middlewares/updateCounter';
import { MyContext } from '../types/context';

export async function getUpdatesStats(ctx: MyContext) {
  if (ctx.from?.id !== DADDY) return;

  ctx.deleteMessage().catch(() => {});

  ctx
    .reply(
      `${updates.count} updates in ${(
        updates.seconds_since_start() /
        60 /
        60
      ).toFixed(2)}h\nawg ${(
        updates.count /
        (updates.seconds_since_start() / 60 / 60)
      ).toFixed(2)} per hour\n${updates.messages} of it are messages`
    )
    .catch((e) => console.log('cant send stats'));
}

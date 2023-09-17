import { DADDY } from '../consts/const';
import { updates } from '../middlewares/messageCounter';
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
      ).toFixed(2)}h\navg ${(
        updates.count /
        (updates.seconds_since_start() / 60 / 60)
      ).toFixed(2)} per hour\n${updates.messages} of it are messages`
    )
    .catch((e) => console.log('cant send stats'));
}

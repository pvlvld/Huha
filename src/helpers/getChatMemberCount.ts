import { GrammyError } from 'grammy';
import { bot } from '../bot';
import sleep from '../utils/sleep';
import * as cache from '../utils/cache';
import getTimeUntilNextDay from '../utils/getTimeUntilNextDay';

async function getChatMemberCount(chat_id: number | bigint): Promise<number> {
  let member_count: number | undefined;

  try {
    member_count = cache.getChatMemberCount(chat_id);

    return member_count ?? (await bot.api.getChatMemberCount(Number(chat_id)));
  } catch (error) {
    if (
      error instanceof GrammyError &&
      error.description.includes('retry after')
    ) {
      const sleepTimeSeconds = parseInt(error.description);
      await sleep((sleepTimeSeconds + 1) * 1000);

      member_count = await getChatMemberCount(chat_id);
      cache.setChatMemberCount(
        chat_id,
        member_count,
        getTimeUntilNextDay.seconds()
      );

      return member_count;
    } else {
      console.error(error);
      return 0;
    }
  }
}

export default getChatMemberCount;

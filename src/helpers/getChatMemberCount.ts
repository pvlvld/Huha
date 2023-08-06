import { GrammyError } from 'grammy';
import { bot } from '../bot';
import sleep from '../utils/sleep';

async function getChatMemberCount(chat_id: number | bigint): Promise<number> {
  try {
    return await bot.api.getChatMemberCount(Number(chat_id));
  } catch (error) {
    if (
      error instanceof GrammyError &&
      error.description.includes('retry after')
    ) {
      const sleepTimeSeconds = parseInt(error.description);
      await sleep((sleepTimeSeconds + 1) * 1000);

      return getChatMemberCount(chat_id);
    } else {
      console.error(error);
      return 0;
    }
  }
}

export default getChatMemberCount;

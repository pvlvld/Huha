import { bot } from '../bot';
import { errorHandler } from '../handlers/errorHandler';
import Cache from '../utils/cache';

export async function getLinkedChannel(
  chat_id: bigint
): Promise<number | undefined> {
  const cacheKey = `${chat_id}_linkedChannel`;
  if (Cache.has(cacheKey)) return Cache.get(cacheKey);

  const chat_info = await bot.api
    .getChat(Number(chat_id))
    .catch((err) => errorHandler(err, undefined, getLinkedChannel.name));
  if (!chat_info || !('linked_chat_id' in chat_info)) return undefined;

  const linkedChannel = chat_info.linked_chat_id;
  if (!linkedChannel) return undefined;

  Cache.set(cacheKey, linkedChannel);
  return linkedChannel;
}

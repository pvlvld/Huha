import { bot } from "../bot";
import { errorHandler } from "../handlers/errorHandler";
import CACHE from "../utils/cache";

// TODO: Test how work, if sossible - avoid
export async function getLinkedChannel(chat_id: bigint): Promise<number | undefined> {
  let linkedChannel = CACHE.chat.linkedChannel.get(chat_id);
  if (linkedChannel) return linkedChannel;

  const chat_info = await bot.api
    .getChat(Number(chat_id))
    .catch((err) => errorHandler(err, undefined, getLinkedChannel.name));
  if (!chat_info || !("linked_chat_id" in chat_info)) {
    CACHE.chat.linkedChannel.set(chat_id, -1);
    return undefined;
  }

  linkedChannel = chat_info.linked_chat_id;
  if (!linkedChannel) return undefined;

  CACHE.chat.linkedChannel.set(chat_id, linkedChannel);
  return linkedChannel;
}

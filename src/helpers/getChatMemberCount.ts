import { GrammyError } from "grammy";
import { bot } from "../bot";
import CACHE from "../utils/cache";

async function getChatMemberCount(chat_id: number | bigint): Promise<number> {
    try {
        return (
            CACHE.chat.memberCount.get(chat_id) ??
            (await bot.api.getChatMemberCount(Number(chat_id)))
        );
    } catch (error) {
        // Not asked again until the limit is over. Waiting here would hold up the update for that long.
        if (error instanceof GrammyError && error.parameters.retry_after) {
            CACHE.chat.memberCount.set(chat_id, 0, error.parameters.retry_after);
        }
        console.error(error);
        return 0;
    }
}

export default getChatMemberCount;

import { type Api, GrammyError } from "grammy";
import CACHE from "../../core/cache";
import { logger } from "../../core/logger";

async function getChatMemberCount(api: Api, chat_id: number | bigint): Promise<number> {
    try {
        return (
            CACHE.chat.memberCount.get(chat_id) ?? (await api.getChatMemberCount(Number(chat_id)))
        );
    } catch (error) {
        // Not asked again until the limit is over. Waiting here would hold up the update for that long.
        if (error instanceof GrammyError && error.parameters.retry_after) {
            CACHE.chat.memberCount.set(chat_id, 0, error.parameters.retry_after);
        }
        logger.error(error);
        return 0;
    }
}

export default getChatMemberCount;

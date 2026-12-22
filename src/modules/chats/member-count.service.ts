import { type Api, GrammyError } from "grammy";
import config from "../../config";
import CACHE from "./cache";
import * as dbGroup from "./chats.repository";
import { logger } from "../../core/logger";

export async function getChatMemberCount(api: Api, chat_id: number | bigint): Promise<number> {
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

/** Refreshes the stored member count of every chat. */
export async function updateGroupsMemberCount(api: Api) {
    try {
        for (const id of await dbGroup.getIds()) {
            const count = await api.getChatMemberCount(Number(id)).catch(() => 0);
            if (count === 0) continue;

            await dbGroup.setMemberCount(id, count).catch(() => {});
        }

        return true;
    } catch (e) {
        api.sendMessage(config.DADDY, `updateGroupsMemberCount error:\n${e}`).catch(() => {});
        logger.error(e);

        return false;
    }
}

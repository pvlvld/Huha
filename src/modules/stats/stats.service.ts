import type { Api } from "grammy";
import * as cron from "node-cron";
import { logger } from "../../core/logger";
import { dbGroup, updateGroupsMemberCount } from "../chats";
import MessageStats from "./message-stats";
import * as dbStats from "./stats.repository";

let scheduler: cron.ScheduledTask;

export async function startStatsCollecting(api: Api) {
    if (scheduler) {
        logger.info("Stats already collecting.");
        return scheduler;
    }

    scheduler = cron.schedule(
        "0 * * * *", //Every hour at 00 minutes
        async ({ dateLocalIso }) => {
            // The time in the timezone below, such as 2030-01-15T00:00:00.000+02:00.
            if (dateLocalIso.slice(11, 13) === "00") {
                await startNewStatsDay(api);
                await dbStats.create(await getStats());
                return;
            }

            const stored = await dbStats.get(new Date());
            if (!stored) {
                await dbStats.create(await getStats());
                return;
            }
            dbStats.update(mergeLiveAndDbStats(await getStats(), stored));
        },
        { timezone: "Europe/Kiev" },
    );
}

async function startNewStatsDay(api: Api) {
    MessageStats.reset();
    await updateGroupsMemberCount(api);
}

async function getStats(): Promise<dbStats.IStatsInput> {
    return {
        day: new Date(),
        total_messages: MessageStats.getMessages(),
        deleted_messages: MessageStats.getDeletedMessages(),
        groups: (await dbGroup.getGroupsCount()) ?? 0,
        users: await dbGroup.getTotalMembersCount(),
    };
}

/** A stored count above the live one is from before a restart: it is added to the live one. */
function mergeLiveAndDbStats(
    live: dbStats.IStatsInput,
    stored: dbStats.IStatsInput,
): dbStats.IStatsInput {
    let { total_messages, deleted_messages } = live;

    if (stored.total_messages > total_messages) {
        total_messages += stored.total_messages;
        MessageStats.addMessages(stored.total_messages);
    }

    if (stored.deleted_messages > deleted_messages) {
        deleted_messages += stored.deleted_messages;
        MessageStats.addDeletedMessages(stored.deleted_messages);
    }

    return { ...live, day: stored.day, total_messages, deleted_messages };
}

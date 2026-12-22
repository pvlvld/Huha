import { logger } from "../../core/logger";
import type { StatsInput } from "../chats/db.types";
import * as DBStats from "./stats";
import * as DBGroups from "../chats/group";
import MessageStats from "./messageStats";
import * as cron from "node-cron";
import type { Api } from "grammy";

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
                await DBStats.create(await getStats());
            } else {
                const todayFromDb = await DBStats.get(new Date());
                if (!todayFromDb) {
                    await DBStats.create(await getStats());
                }
                DBStats.update(mergeLiveAndDbStats(await getStats(), todayFromDb as StatsInput));
            }
            //
        },
        {
            timezone: "Europe/Kiev",
        },
    );
}

async function startNewStatsDay(api: Api) {
    MessageStats.reset();
    await DBGroups.updateGroupsMemberCount(api);
}

async function getStats(): Promise<StatsInput> {
    return {
        day: new Date(),
        total_messages: MessageStats.get_msg(),
        deleted_messages: MessageStats.get_del_msg(),
        groups: (await DBGroups.getGroupsCount()) ?? 0,
        users: await DBGroups.getTotalMembersCount(),
    };
}

function mergeLiveAndDbStats(live_stats: StatsInput, db_stats: StatsInput): StatsInput {
    if (+db_stats.total_messages > +live_stats.total_messages) {
        live_stats.total_messages += +db_stats.total_messages;
        MessageStats.add_msg(+db_stats.total_messages);
    }

    if (+db_stats.deleted_messages > +live_stats.deleted_messages) {
        live_stats.deleted_messages += +db_stats.deleted_messages;
        MessageStats.add_del_msg(+db_stats.deleted_messages);
    }

    return {
        day: db_stats.day,
        total_messages: +live_stats.total_messages,
        deleted_messages: +live_stats.deleted_messages,
        groups: +live_stats.groups,
        users: +live_stats.users,
    };
}

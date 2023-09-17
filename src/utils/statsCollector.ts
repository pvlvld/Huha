import type { StatsInput } from '../types/db';
import * as DBStats from '../db/stats';
import * as DBGroups from '../db/group';
import { updates } from '../middlewares/messageCounter';
import DeletedMsgCounter from './deletedMsgCounter';

let isCollecting = false;

export async function startStatsCollecting() {
  if (isCollecting) {
    console.log('Stats already collecting.');
    return;
  }

  isCollecting = true;

  // First call immediately
  statsCollector();
  // 10m interval
  setInterval(statsCollector, 600_000);
}

async function statsCollector() {
  const todayFromDb = await DBStats.get(new Date());
  const isTodayInDb = Boolean(todayFromDb);

  switch (isTodayInDb) {
    case true:
      //@ts-expect-error // todayFromDb "may be" null
      DBStats.update(mergeLiveAndDbStats(await getStats(), todayFromDb));
      //@ts-expect-error // same. In case if bot restarted date will be set to correct
      updates.time_start = todayFromDb?.day.getMilliseconds();
      break;

    case false:
      await startNewStatsDay();
      DBStats.create(await getStats());
      break;
  }
}

async function startNewStatsDay() {
  DeletedMsgCounter.reset();
  updates.reset();
  await DBGroups.updateGroupsMemberCount();
}

async function getStats(): Promise<StatsInput> {
  return {
    day: new Date(),
    total_messages: updates.messages,
    deleted_messages: DeletedMsgCounter.counter,
    groups: (await DBGroups.getGroupsCount()) ?? 0,
    users: await DBGroups.getTotalMembersCount(),
  };
}

function mergeLiveAndDbStats(
  live_stats: StatsInput,
  db_stats: StatsInput
): StatsInput {
  if (db_stats.total_messages > live_stats.total_messages) {
    const total_messages = db_stats.total_messages + live_stats.total_messages;
    live_stats.total_messages = total_messages;
    updates.messages = total_messages;
  }

  if (db_stats.deleted_messages > live_stats.deleted_messages) {
    const deleted_messages =
      db_stats.deleted_messages + live_stats.deleted_messages;
    live_stats.deleted_messages = deleted_messages;
    DeletedMsgCounter.counter = deleted_messages;
  }

  return {
    day: db_stats.day,
    total_messages: live_stats.total_messages,
    deleted_messages: live_stats.deleted_messages,
    groups: live_stats.groups,
    users: live_stats.users,
  };
}

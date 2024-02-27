import type { StatsInput } from '../types/db';
import * as DBStats from '../db/stats';
import * as DBGroups from '../db/group';
import MessageStats from './messageStats';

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
      DBStats.update(
        mergeLiveAndDbStats(await getStats(), todayFromDb as StatsInput)
      );
      break;

    case false:
      await startNewStatsDay();
      DBStats.create(await getStats());
      break;
  }
}

async function startNewStatsDay() {
  MessageStats.reset();
  await DBGroups.updateGroupsMemberCount();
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

function mergeLiveAndDbStats(
  live_stats: StatsInput,
  db_stats: StatsInput
): StatsInput {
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

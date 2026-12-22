import { afterEach, beforeEach, expect, jest, test } from "bun:test";
import { bot, createGroup, createUser, settle, telegram } from "../../support/bot";
import { db } from "../../support/fakePrisma";
import MessageStats from "../../../src/modules/stats/message-stats";
import { startStatsCollecting } from "../../../src/modules/stats/stats.service";

let stopCollecting = () => {};

beforeEach(() => MessageStats.reset());
afterEach(() => stopCollecting());

/** Starts the hourly job a moment before the given time (UTC) and lets it run at that time. */
async function runAt(time: string): Promise<void> {
    jest.useFakeTimers({ now: new Date(time).getTime() - 2000 });
    await startStatsCollecting(bot.api); // creates the job once per file, later calls return it
    const job = (await startStatsCollecting(bot.api))!;
    stopCollecting = () => job.stop();
    job.start(); // with the timers of this test
    await tick(3000);
}

async function tick(ms: number): Promise<void> {
    jest.advanceTimersByTime(ms);
    await settle();
}

const HOUR = 3_600_000;

function storeDay(day: string, total_messages: number, deleted_messages = 0): void {
    db.stats.set(day, {
        day: new Date(day),
        total_messages,
        deleted_messages,
        groups: 1,
        users: 10,
    });
}

test("the first run of a day stores what was counted so far", async () => {
    await createGroup({ owner: createUser(), settings: { gif: false }, memberCount: 30 });
    await createGroup({ owner: createUser(), settings: { gif: false }, memberCount: 12 });
    MessageStats.addMessages(7);
    MessageStats.addDeletedMessages(2);

    await runAt("2030-01-15T10:00:00Z");

    expect(db.stats.get("2030-01-15")).toMatchObject({
        total_messages: 7,
        deleted_messages: 2,
        groups: 2,
        users: 42,
    });
});

test("nothing is stored between full hours, and every full hour updates the day", async () => {
    MessageStats.addMessages(7);
    await runAt("2030-01-15T10:00:00Z");

    MessageStats.addMessages(3);
    await tick(HOUR - 10_000);
    expect(db.stats.get("2030-01-15")).toMatchObject({ total_messages: 7 });

    await tick(10_000);
    expect(db.stats.get("2030-01-15")).toMatchObject({ total_messages: 10 });
    expect(db.stats.size).toBe(1);
});

test("after a restart, new messages are added to those stored earlier that day, only once", async () => {
    storeDay("2030-01-15", 100, 20);
    MessageStats.addMessages(5);
    MessageStats.addDeletedMessages(1);

    await runAt("2030-01-15T10:00:00Z");
    expect(db.stats.get("2030-01-15")).toMatchObject({ total_messages: 105, deleted_messages: 21 });

    await tick(HOUR);
    expect(db.stats.get("2030-01-15")).toMatchObject({ total_messages: 105, deleted_messages: 21 });
});

test("after a restart, stored messages are lost when more new ones came before the first run", async () => {
    storeDay("2030-01-15", 100);
    MessageStats.addMessages(150);

    await runAt("2030-01-15T10:00:00Z");

    // A restart is guessed from the stored number being the larger one.
    expect(db.stats.get("2030-01-15")).toMatchObject({ total_messages: 150 });
});

test("at midnight in Kyiv the counters restart and member counts are refreshed", async () => {
    const group = await createGroup({
        owner: createUser(),
        settings: { gif: false },
        memberCount: 10,
    });
    telegram.addChat({ info: group, members: new Map(), memberCount: 42 });
    MessageStats.addMessages(100);

    await runAt("2030-01-14T22:00:00Z"); // 00:00 on January 15 in Kyiv

    expect(MessageStats.getMessages()).toBe(0);
    expect(db.groups.get(BigInt(group.id))?.member_count).toBe(42);
});

test("messages of one Kyiv day are counted again in the next one", async () => {
    storeDay("2030-01-14", 100);
    MessageStats.addMessages(100);

    await runAt("2030-01-14T22:00:00Z"); // 00:00 on January 15 in Kyiv
    MessageStats.addMessages(5);
    // One hour at a time, so that every run finishes before the next one.
    await tick(HOUR);
    await tick(HOUR);

    // Rows use the UTC date and the job uses Kyiv time, so at midnight in Kyiv the previous row still matches.
    expect(db.stats.get("2030-01-14")).toMatchObject({ total_messages: 105 });
    expect(db.stats.get("2030-01-15")).toMatchObject({ total_messages: 105 });
});

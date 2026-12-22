import { beforeEach, expect, setSystemTime, test } from "bun:test";
import MessageStats from "../../../src/modules/stats/message-stats";

beforeEach(() => {
    setSystemTime(new Date("2030-01-31T09:00:00"));
    MessageStats.reset();
});

test("messages and deleted messages are counted separately", () => {
    MessageStats.count_msg();
    MessageStats.count_msg();
    MessageStats.count_del_msg();
    MessageStats.add_msg(10);
    MessageStats.add_del_msg(5);

    expect(MessageStats.get_msg()).toBe(12);
    expect(MessageStats.get_del_msg()).toBe(6);

    MessageStats.reset();
    expect([MessageStats.get_msg(), MessageStats.get_del_msg()]).toEqual([0, 0]);
});

test("time is counted from the midnight before the last reset", () => {
    expect(MessageStats.seconds_since_midnight()).toBe(9 * 3600);

    // Without a reset the next midnight changes nothing, which keeps the average per hour correct.
    setSystemTime(new Date("2030-02-01T01:00:00"));
    expect(MessageStats.seconds_since_midnight()).toBe(25 * 3600);

    MessageStats.reset();
    expect(MessageStats.seconds_since_midnight()).toBe(3600);
});

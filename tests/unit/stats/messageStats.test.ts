import { beforeEach, expect, setSystemTime, test } from "bun:test";
import MessageStats from "../../../src/modules/stats/message-stats";

beforeEach(() => {
    setSystemTime(new Date("2030-01-31T09:00:00"));
    MessageStats.reset();
});

test("messages and deleted messages are counted separately", () => {
    MessageStats.countMessage();
    MessageStats.countMessage();
    MessageStats.countDeletedMessage();
    expect(MessageStats.getMessages()).toBe(2);
    expect(MessageStats.getDeletedMessages()).toBe(1);

    MessageStats.reset();
    expect([MessageStats.getMessages(), MessageStats.getDeletedMessages()]).toEqual([0, 0]);
});

test("time is counted from the midnight before the last reset", () => {
    expect(MessageStats.secondsSinceMidnight()).toBe(9 * 3600);

    // Without a reset the next midnight changes nothing, which keeps the average per hour correct.
    setSystemTime(new Date("2030-02-01T01:00:00"));
    expect(MessageStats.secondsSinceMidnight()).toBe(25 * 3600);

    MessageStats.reset();
    expect(MessageStats.secondsSinceMidnight()).toBe(3600);
});

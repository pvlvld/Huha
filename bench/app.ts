/**
 * The only file of the benchmark that knows the bot's insides. When a refactor moves something,
 * change it here: the numbers stay comparable as long as these exports keep their meaning.
 */
import { mock } from "bun:test";

/** Duration of every Russian-text check since the last `splice`, in µs. */
export const detectionTimes: number[] = [];

// The bot times the check itself with this module; here the same two points are recorded precisely.
// It must be mocked before the bot is imported.
mock.module("../src/modules/moderation/perf-metrics.service", () => ({
    markColdStart: () => {},
    startTimer: () => {
        const start = Bun.nanoseconds();
        return () => void detectionTimes.push((Bun.nanoseconds() - start) / 1000);
    },
    resetMetrics: () => {},
    getStatusText: () => "",
}));

export const { bot, telegram, botOwner, createGroup, createMessage, createUser, settle } =
    await import("../tests/support/bot");
export { stubHttp } from "../tests/support/network";

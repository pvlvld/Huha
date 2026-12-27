/**
 * The only file of the benchmark that knows the bot's insides. When a refactor moves something,
 * change it here: the numbers stay comparable as long as these exports keep their meaning.
 */
import { mock } from "bun:test";

/** Duration of every Russian-text check since the last `splice`, in µs. */
export const detectionTimes: number[] = [];

// Times the detector from the outside. It must be mocked before the bot is imported.
const detection = { ...(await import("../src/detection")) };
mock.module("../src/detection", () => ({
    ...detection,
    createDetector: (deps: Parameters<typeof detection.createDetector>[0]) => {
        const detect = detection.createDetector(deps);
        return (...args: Parameters<typeof detect>) => {
            const start = Bun.nanoseconds();
            const verdict = detect(...args);
            detectionTimes.push((Bun.nanoseconds() - start) / 1000);
            return verdict;
        };
    },
}));

export const { bot, telegram, botOwner, createGroup, createMessage, createUser, settle } =
    await import("../tests/support/bot");
export { stubHttp } from "../tests/support/network";

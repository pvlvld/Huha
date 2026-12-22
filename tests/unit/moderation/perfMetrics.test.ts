import { afterEach, beforeEach, describe, expect, spyOn, test } from "bun:test";
import { performance } from "node:perf_hooks";
import {
    getStatusText,
    markColdStart,
    resetMetrics,
    startTimer,
} from "../../../src/modules/moderation/perf-metrics.service";

let clock: ReturnType<typeof spyOn>;
let now = 0;

beforeEach(() => {
    now = 1000;
    clock = spyOn(performance, "now").mockImplementation(() => now);
    resetMetrics();
});

afterEach(() => void clock.mockRestore());

function recordCheck(microseconds: number): void {
    now = 0; // keeps the subtraction exact
    const stop = startTimer();
    now = microseconds / 1000;
    stop();
}

const detection = () => getStatusText().split("\n").slice(-2).join("\n");

describe("the detection times in the status text", () => {
    test("are zeros when nothing was measured", () => {
        expect(detection()).toContain("last 0 of 0 msgs");
        expect(detection()).toContain("avg 0.0, p50 0.0, p90 0.0, p99 0.0, max 0.0");
    });

    test("show the average, the percentiles and the maximum in microseconds, whatever the order", () => {
        for (let i = 100; i >= 1; i--) recordCheck(i * 10);

        expect(detection()).toContain("last 100 of 100 msgs");
        expect(detection()).toContain("avg 505, p50 510, p90 910, p99 1000, max 1000");
    });

    test("have one decimal below 100", () => {
        recordCheck(12.34);

        expect(detection()).toContain("avg 12.3, p50 12.3, p90 12.3, p99 12.3, max 12.3");
    });

    test("cover the last 10000 checks, while the total keeps growing", () => {
        recordCheck(5000);
        for (let i = 0; i < 10_000; i++) recordCheck(20);

        expect(detection()).toContain("last 10000 of 10001 msgs");
        expect(detection()).toContain("max 20.0");
    });

    test("start again after a reset, and the text says how long ago that was", () => {
        recordCheck(700);
        now = 0;
        resetMetrics();
        recordCheck(30);
        now = 5 * 60_000;

        expect(detection()).toContain("last 1 of 1 msgs, since reset 5 min ago");
        expect(detection()).toContain("max 30.0");
    });
});

describe("the cold start marks in the status text", () => {
    test("keep the time of the first call and survive a reset", () => {
        now = 1500;
        markColdStart("test mark");
        now = 9000;
        markColdStart("test mark");
        resetMetrics();

        expect(getStatusText()).toContain("  test mark: 1500 ms");
    });
});

// Owner-only runtime metrics: memory, cold start, ru-detection latency.
// Exposed only via the DADDY-gated !status command.
import { performance } from "node:perf_hooks";

const SAMPLE_SIZE = 10_000;
const samples = new Float64Array(SAMPLE_SIZE); // detection time, µs
let sampleIdx = 0;
let sampleCount = 0;
let totalChecks = 0;
let resetAt: number | null = null; // performance.now() of the last reset

const coldStart: Record<string, number> = {};

/** Mark a startup milestone once, in ms since process start. */
export function markColdStart(name: string) {
    if (coldStart[name] === undefined) coldStart[name] = performance.now();
}

/** Returns a stop function that records elapsed µs. */
export function startTimer() {
    const t0 = performance.now();
    return () => {
        samples[sampleIdx] = (performance.now() - t0) * 1000;
        sampleIdx = (sampleIdx + 1) % SAMPLE_SIZE;
        if (sampleCount < SAMPLE_SIZE) sampleCount++;
        totalChecks++;
    };
}

/** Drop collected detection samples, e.g. to exclude JIT warmup. Cold start marks stay. */
export function resetMetrics() {
    sampleIdx = 0;
    sampleCount = 0;
    totalChecks = 0;
    resetAt = performance.now();
}

function percentile(sorted: Float64Array, p: number) {
    if (sorted.length === 0) return 0;
    return sorted[Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length))];
}

const mb = (b: number) => Math.round(b / 1024 / 1024);
const fmt = (n: number) => (n >= 100 ? n.toFixed(0) : n.toFixed(1));

export function getStatusText() {
    const m = process.memoryUsage();
    const sorted = samples.slice(0, sampleCount).sort();
    const avg = sampleCount ? sorted.reduce((a, b) => a + b, 0) / sampleCount : 0;
    const cold = Object.entries(coldStart)
        .map(([k, v]) => `  ${k}: ${v.toFixed(0)} ms`)
        .join("\n");

    return [
        `runtime: ${process.release.name} ${process.version}, uptime ${(process.uptime() / 3600).toFixed(1)} h`,
        `memory: rss ${mb(m.rss)} MB, heapTotal ${mb(m.heapTotal)} MB, heapUsed ${mb(m.heapUsed)} MB, external ${mb(m.external)} MB`,
        `cold start (ms since process start):\n${cold || "  -"}`,
        `ru detection, last ${sampleCount} of ${totalChecks} msgs${resetAt === null ? "" : `, since reset ${((performance.now() - resetAt) / 60000).toFixed(0)} min ago`} (µs):`,
        `  avg ${fmt(avg)}, p50 ${fmt(percentile(sorted, 50))}, p90 ${fmt(percentile(sorted, 90))}, p99 ${fmt(percentile(sorted, 99))}, max ${fmt(sorted[sampleCount - 1] ?? 0)}`,
    ].join("\n");
}

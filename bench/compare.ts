// bun bench/compare.ts <before.json> <after.json>
// Lower is better for times (µs), higher for msgs_per_s.
export {};

const [before, after] = await Promise.all(
    process.argv.slice(2, 4).map((file) => Bun.file(file).json()),
);
if (!after) throw new Error("Usage: bun bench/compare.ts <before.json> <after.json>");

for (const file of [before, after]) console.log(Object.values(file.meta).join(", "));
const names = new Set([...Object.keys(before.metrics), ...Object.keys(after.metrics)]);
const width = Math.max(...[...names].map((name) => name.length));
for (const name of names) {
    const a: number | undefined = before.metrics[name];
    const b: number | undefined = after.metrics[name];
    const change =
        a && b !== undefined ? `${b >= a ? "+" : ""}${((b / a - 1) * 100).toFixed(1)}%` : "-";
    console.log(
        `${name.padEnd(width)}  ${String(a ?? "-").padStart(9)}  ${String(b ?? "-").padStart(9)}  ${change.padStart(8)}`,
    );
}

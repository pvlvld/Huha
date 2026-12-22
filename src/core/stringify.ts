/** JSON for the logs: `JSON.stringify` alone throws on a BigInt. */
export function stringify(obj: unknown): string {
    return JSON.stringify(obj, (_key, value) =>
        typeof value === "bigint" ? value.toString() : value,
    );
}

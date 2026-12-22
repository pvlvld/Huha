export function stringify(obj: {}): string {
    return JSON.stringify(
        obj,
        // FIX: JSON.stringify() doesn't know how to serialize a BigInt
        (key, value) => (typeof value === "bigint" ? value.toString() : value),
    );
}

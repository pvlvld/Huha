import { readFile, rename, writeFile } from "node:fs/promises";

let lastWrite: Promise<unknown> = Promise.resolve();

/** Adds or removes one line of a text file. The new file replaces the old one whole, so a crash cannot cut it short. */
export function saveLine(path: string, line: string, action: "add" | "remove"): Promise<void> {
    // One at a time: two edits at once would each lose the other's line.
    const write = lastWrite.then(async () => {
        const lines = (await readFile(path, "utf-8")).split("\n").filter((l) => l !== line);
        if (lines.at(-1) === "") lines.pop();
        if (action === "add") lines.push(line);
        await writeFile(`${path}.tmp`, lines.join("\n") + "\n");
        await rename(`${path}.tmp`, path);
    });
    lastWrite = write.catch(() => {});
    return write;
}

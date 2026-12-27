import { expect, test } from "bun:test";
import { mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

// The query gets past the fake that the preload puts in place of this module.
const real = "../../../src/infra/list-file.ts?real";
const { saveLine } = (await import(real)) as typeof import("../../../src/infra/list-file");

async function withFile(content: string, run: (path: string) => Promise<unknown>) {
    const dir = await mkdtemp(join(tmpdir(), "list-file-"));
    try {
        const path = join(dir, "list.txt");
        await writeFile(path, content);
        await run(path);
        expect(await readdir(dir)).toEqual(["list.txt"]);
        return await readFile(path, "utf-8");
    } finally {
        await rm(dir, { recursive: true });
    }
}

test.each(["# list\nодин #raid\n", "# list\nодин #raid"])(
    "a line is added at the end, the rest stays: %j",
    async (content) => {
        const saved = await withFile(content, (path) => saveLine(path, "два", "add"));
        expect(saved).toBe("# list\nодин #raid\nдва\n");
    },
);

test("only the whole line is removed, wherever it repeats", async () => {
    const saved = await withFile("два\nдвадцять\nдва\nодин\n", (path) =>
        saveLine(path, "два", "remove"),
    );
    expect(saved).toBe("двадцять\nодин\n");
});

test("edits made at once are all kept, also after one that failed", async () => {
    const saved = await withFile("a\n", async (path) => {
        const failed = saveLine(`${path}.missing`, "x", "add");
        const edits = [
            saveLine(path, "b", "add"),
            saveLine(path, "a", "remove"),
            saveLine(path, "c", "add"),
        ];
        await expect(failed).rejects.toThrow("ENOENT");
        await Promise.all(edits);
    });
    expect(saved).toBe("b\nc\n");
});

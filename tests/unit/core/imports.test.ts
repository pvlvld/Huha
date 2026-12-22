import { expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

const SRC = resolve(import.meta.dir, "../../../src");
const transpiler = new Bun.Transpiler({ loader: "ts" });

const files = [...new Bun.Glob("**/*.ts").scanSync(SRC)].map((file) => join(SRC, file));

function resolveImport(from: string, specifier: string) {
    const base = resolve(dirname(from), specifier);
    const found = [`${base}.ts`, `${base}.d.ts`, join(base, "index.ts"), base].find(
        (path) => path.endsWith(".ts") && existsSync(path),
    );
    if (!found && !/\.\w+$/.test(specifier))
        throw new Error(`Cannot resolve ${specifier} from ${from}`);
    return found;
}

/** Imports that exist at run time: type-only ones are erased. */
const runtimeImports = (file: string) =>
    transpiler
        .scanImports(readFileSync(file, "utf8"))
        .filter((entry) => entry.path.startsWith("."))
        .flatMap((entry) => resolveImport(file, entry.path) ?? []);

/** Every relative import, type-only ones too: the boundaries are about knowing, not only running. */
const allImports = (file: string) =>
    [
        ...readFileSync(file, "utf8").matchAll(
            /(?:from\s+|import\s*\(\s*|import\s+)["'](\.[^"']*)["']/g,
        ),
    ].flatMap((match) => resolveImport(file, match[1]) ?? []);

const name = (file: string) => relative(SRC, file);

test("no import cycles", () => {
    const graph = new Map(files.map((file) => [file, runtimeImports(file)]));
    const done = new Set<string>();
    const path: string[] = [];
    const cycles: string[] = [];

    function visit(file: string) {
        if (done.has(file)) return;
        const start = path.indexOf(file);
        if (start >= 0) {
            cycles.push([...path.slice(start), file].map(name).join(" > "));
            return;
        }
        path.push(file);
        for (const next of graph.get(file) ?? []) visit(next);
        path.pop();
        done.add(file);
    }
    for (const file of files) visit(file);

    expect(cycles).toEqual([]);
});

test("the detection engine imports nothing outside itself", () => {
    const outside = files
        .filter((file) => name(file).startsWith("detection/"))
        .flatMap((file) =>
            allImports(file)
                .filter((target) => !name(target).startsWith("detection/"))
                .map((target) => `${name(file)} > ${name(target)}`),
        );

    expect(outside).toEqual([]);
});

test("a module is imported from outside only through its index.ts", () => {
    const moduleOf = (file: string) => name(file).match(/^modules\/([^/]+)\//)?.[1];
    const reaching = files.flatMap((file) =>
        allImports(file)
            .filter((target) => {
                const module = moduleOf(target);
                return (
                    module &&
                    module !== moduleOf(file) &&
                    name(target) !== `modules/${module}/index.ts`
                );
            })
            .map((target) => `${name(file)} > ${name(target)}`),
    );

    expect(reaching).toEqual([]);
});

/** Which modules each module may import: the order is chats, chat-settings, moderation, then the rest. */
const MAY_USE: Record<string, string[]> = {
    chats: [],
    stats: ["chats"],
    "chat-settings": ["chats"],
    moderation: ["chats", "chat-settings", "stats"],
    "owner-tools": ["chats", "chat-settings", "moderation"],
    extras: ["chats", "chat-settings", "moderation"],
    "join-requests": ["chats", "chat-settings", "moderation"],
};
const SHARED = ["core/", "infra/", "config/", "detection/"];

test("imports only go towards the core", () => {
    const moduleOf = (file: string) => name(file).match(/^modules\/([^/]+)\//)?.[1];
    const wrong = files.flatMap((file) => {
        const from = moduleOf(file);
        const shared = SHARED.some((dir) => name(file).startsWith(dir));
        return allImports(file)
            .filter((target) => {
                const to = moduleOf(target);
                return to && to !== from && (shared || (from && !MAY_USE[from]?.includes(to)));
            })
            .map((target) => `${name(file)} > ${name(target)}`);
    });

    expect(wrong).toEqual([]);
});

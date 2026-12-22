// bun run bench [--json <file>]
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";

const { values } = parseArgs({ options: { json: { type: "string" } } });
const suite = Bun.spawn([process.execPath, "test", "--isolate", "./bench/suite.ts"], {
    cwd: join(import.meta.dir, ".."),
    env: { ...process.env, BENCH_JSON: values.json ? resolve(values.json) : "" },
    stdio: ["inherit", "inherit", "inherit"],
});
process.exit(await suite.exited);

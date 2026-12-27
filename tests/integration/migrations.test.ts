import { expect, test } from "bun:test";
import { describeIntegration } from "../support/integration";
import { services } from "../support/mode";

const ROOT = `${import.meta.dir}/../..`;

describeIntegration("migrations", () => {
    test("applied to an empty database, they give exactly the tables that schema.prisma describes", async () => {
        const diff = Bun.spawn(
            [
                ...[process.execPath, "--bun", `${ROOT}/node_modules/prisma/build/index.js`],
                ...["migrate", "diff", "--exit-code"],
                "--from-config-datasource",
                ...["--to-schema", `${ROOT}/prisma/schema.prisma`],
            ],
            // No update check and no telemetry: tests must not use the network.
            {
                cwd: ROOT,
                env: {
                    ...process.env,
                    DATABASE_URL: services!.databaseUrl,
                    CHECKPOINT_DISABLE: "1",
                },
                stdout: "pipe",
                stderr: "pipe",
            },
        );
        const [output, errors, exitCode] = await Promise.all([
            new Response(diff.stdout).text(),
            new Response(diff.stderr).text(),
            diff.exited,
        ]);

        // The output lists the differences. Exit code 2 means there are some, 1 means an error.
        expect({ output: output.trim(), errors, exitCode }).toMatchObject({
            output: "No difference detected.",
            exitCode: 0,
        });
    }, 30_000);
});

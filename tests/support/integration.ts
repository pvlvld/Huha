import { afterAll, beforeAll, describe } from "bun:test";
import { services } from "./mode";

const MIGRATIONS = `${import.meta.dir}/../../prisma/migrations`;

/**
 * Like `describe`, for tests that need real Postgres and Redis. Skipped unless both TEST_DATABASE_URL and
 * TEST_REDIS_URL are set. The file gets its own Postgres schema, built from the real migrations and dropped
 * at the end. Use it once per file.
 */
export function describeIntegration(name: string, body: () => void): void {
    if (!services) {
        console.warn(
            `SKIPPED "${name}": set TEST_DATABASE_URL and TEST_REDIS_URL to run it (see tests/README.md).`,
        );
        describe.skipIf(true)(name, body);
        return;
    }

    const { database, schema } = services;
    describe(name, () => {
        beforeAll(async () => {
            const sql = new Bun.SQL(database.href, { max: 1 });
            await sql.unsafe(`CREATE SCHEMA "${schema}"`);
            await sql.unsafe(`SET search_path TO "${schema}"`);
            const files = [...new Bun.Glob("*/migration.sql").scanSync(MIGRATIONS)].sort();
            for (const file of files)
                await sql.unsafe(await Bun.file(`${MIGRATIONS}/${file}`).text()).simple();
            await sql.close();
        });

        afterAll(async () => {
            const sql = new Bun.SQL(database.href, { max: 1 });
            await sql.unsafe(`DROP SCHEMA "${schema}" CASCADE`);
            await sql.close();
        });

        body();
    });
}

/** Repeats an assertion until it passes, for work the source does not await. */
export async function eventually(assertion: () => unknown, timeoutMs = 2000): Promise<void> {
    const deadline = Date.now() + timeoutMs;
    for (;;) {
        try {
            await assertion();
            return;
        } catch (error) {
            if (Date.now() > deadline) throw error;
            await Bun.sleep(10);
        }
    }
}

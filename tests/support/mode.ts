/** Decides, per test file, whether Prisma and Redis are faked or point at the test services. */
const LOCAL_HOSTS = ["127.0.0.1", "localhost", "[::1]"];

export const isIntegrationFile = /[\\/]tests[\\/]integration[\\/]/.test(Bun.main);

const databaseUrl = process.env.TEST_DATABASE_URL;
const redisUrl = process.env.TEST_REDIS_URL;

export const services =
    isIntegrationFile && databaseUrl && redisUrl
        ? checkServices(new URL(databaseUrl), new URL(redisUrl))
        : undefined;

function checkServices(database: URL, redis: URL) {
    for (const [name, url] of Object.entries({
        TEST_DATABASE_URL: database,
        TEST_REDIS_URL: redis,
    })) {
        // Do not print the URL itself: it may contain a password.
        if (!LOCAL_HOSTS.includes(url.hostname))
            throw new Error(`${name} must point to a local host, refusing to run.`);
        if (url.search)
            throw new Error(`${name} must not have query parameters: they can override the host.`);
    }
    if (!database.pathname.includes("test")) {
        throw new Error(
            "TEST_DATABASE_URL must name a database with 'test' in it, refusing to run.",
        );
    }
    if (["", "6379"].includes(redis.port)) {
        throw new Error(
            "TEST_REDIS_URL must not use port 6379: that is where a real Redis usually lives.",
        );
    }
    // Every file gets its own schema, so integration files can run in parallel.
    const schema = `test_${crypto.randomUUID().replaceAll("-", "")}`;
    return { database, redis, schema, databaseUrl: `${database.href}?schema=${schema}` };
}

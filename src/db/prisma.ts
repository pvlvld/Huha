import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import cfg from "../cfg";

// The driver ignores `?schema=` of the URL. Raw queries follow the search path, all others the adapter option.
const schema = new URL(cfg.DATABASE_URL).searchParams.get("schema") ?? undefined;
const adapter = new PrismaPg(
    { connectionString: cfg.DATABASE_URL, options: schema && `-c search_path="${schema}"` },
    { schema },
);
const prisma = new PrismaClient({ adapter });

export default prisma;

import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
    schema: "prisma/schema.prisma",
    // Not `env()`: it throws when the variable is unset, and `prisma generate` in the Docker build runs without one.
    datasource: { url: process.env.DATABASE_URL },
});

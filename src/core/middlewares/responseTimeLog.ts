import { logger } from "../logger";
import type { Context, NextFunction } from "grammy";

export async function responseTimeLog(ctx: Context, next: NextFunction) {
    const start = process.hrtime.bigint();
    await next();
    logger.info(`Response time: ${Number(process.hrtime.bigint() - start) / 1e6} ms`);
}

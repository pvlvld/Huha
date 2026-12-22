import { logger } from "../logger";
import type { Context, NextFunction } from "grammy";
import Big from "big.js";

export async function responseTimeLog(ctx: Context, next: NextFunction) {
    const start = String(process.hrtime.bigint());
    await next();
    const ms = new Big(String(process.hrtime.bigint())).minus(start).div(1000000);
    logger.info(`Response time: ${ms.toString()} ms`);
}

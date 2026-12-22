import { run } from "@grammyjs/runner";
import process from "node:process";
import { createApp } from "./app";
import config from "./config";
import { logger } from "./core/logger";
import sleep from "./core/sleep";
import prisma from "./infra/prisma";
import { markColdStart } from "./modules/moderation";

/** Less than pm2's kill_timeout of 30 s, so that the bot exits on its own. */
const SHUTDOWN_LIMIT_MS = 25_000;

const allowed_updates = [
    "message",
    "my_chat_member",
    "chat_member",
    "edited_message",
    "callback_query",
    "chat_join_request",
] as const;

// Many requests are not awaited: one that fails must not take the bot down.
process.on("uncaughtException", (error) => logger.error("Uncaught exception:", error));
process.on("unhandledRejection", (error) => logger.error("Unhandled rejection:", error));

const bot = createApp({ token: config.BOT_TOKEN });
const runner = run(bot, { runner: { fetch: { allowed_updates } } });
markColdStart("polling started");
logger.info("Bot is started.");

// The runner gives up only on what it cannot get over, e.g. a revoked token: exit, pm2 restarts the bot.
runner.task()?.catch((error) => {
    logger.error("Polling failed:", error);
    shutdown(1);
});

process.on("SIGINT", () => shutdown());
process.on("SIGTERM", () => shutdown());

let isShuttingDown = false;

async function shutdown(exitCode = 0) {
    if (isShuttingDown) return;
    isShuttingDown = true;

    logger.info("Shutting down.");
    setTimeout(() => {
        logger.error("Shutdown timed out.");
        process.exit(1);
    }, SHUTDOWN_LIMIT_MS).unref();

    try {
        await runner.stop();
        // `stop` does not wait for the updates that are being handled.
        while (runner.size()) await sleep(100);
        await prisma.$disconnect();
        logger.info("Done.");
    } catch (error) {
        logger.error(error);
        exitCode = 1;
    }
    // Redis and timers would keep the process alive.
    process.exit(exitCode);
}

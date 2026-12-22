import { run } from "@grammyjs/runner";
import process from "node:process";
import { createApp } from "./app";
import config from "./config";
import { logger } from "./core/logger";
import prisma from "./infra/prisma";
import { markColdStart } from "./modules/moderation/perfMetrics";

process.on("uncaughtException", function (err) {
    logger.error(err);
    logger.info("NOT Exiting...");
});

const allowed_updates = [
    "message",
    "my_chat_member",
    "chat_member",
    "edited_message",
    "callback_query",
    "chat_join_request",
] as const;

const bot = createApp({ token: config.BOT_TOKEN });

// await bot.api.deleteWebhook({ drop_pending_updates: true }).catch((e) => {});
const runner = run(bot, { runner: { fetch: { allowed_updates } } });
markColdStart("polling started");
// startStatsCollecting(bot.api);
logger.info("Bot is started.");

process.on("SIGINT", async () => await shutdown());
process.on("SIGTERM", async () => await shutdown());

let shutdownCounter = 0;

async function shutdown() {
    if (shutdownCounter) return;
    shutdownCounter++;

    logger.info("Shutting down.");
    await bot.api.deleteWebhook().then(() => {
        logger.info("Webhook removed");
    });

    await runner.stop();

    await bot.stop().then(() => {
        logger.info("- Bot stopped.");
    });

    await prisma.$disconnect().then(() => {
        logger.info("- Prisma disconnected.");
    });

    logger.info("Done.");
    process.exit();
}

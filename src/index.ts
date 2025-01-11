import { bot } from "./bot";
import { GrammyError, webhookCallback, HttpError } from "grammy";
import * as http from "http";
import prisma from "./db/prisma";
import process from "node:process";
import { getPublicIP } from "./utils/getPublicIP";
import { startStatsCollecting } from "./utils/statsCollector";
import { run } from "@grammyjs/runner";

process.on("uncaughtException", function (err) {
    console.error(err);
    console.log("Node NOT Exiting...");
});

function getDate() {
    return new Date().toLocaleString("uk", {
        timeZone: "Europe/Kyiv",
    });
}

const allowed_updates = [
    "message",
    "my_chat_member",
    "chat_member",
    "edited_message",
    "callback_query",
    "chat_join_request",
] as const;

bot.catch((err) => {
    const ctx = err.ctx;
    console.error(`Error while handling update ${ctx.update.update_id}:`);
    const e = err.error;
    if (e instanceof GrammyError) {
        console.error("Error in request:", e.description);
    } else if (e instanceof HttpError) {
        console.error("Could not contact Telegram:", e);
    } else {
        console.error("Unknown error:", e);
    }
});

let server: http.Server = {} as http.Server;
let runner: ReturnType<typeof run>;

async function main() {
    if (process.env.NODE_ENV === "production") {
        const app = http.createServer(webhookCallback(bot, "http"));

        server = app.listen(Number(process.env.PORT ?? 8443));

        bot.api.deleteWebhook({ drop_pending_updates: true }).then(async () => {
            await bot.api
                .setWebhook(`https://${await getPublicIP()}/${String(process.env.BOT_TOKEN)}`, {
                    allowed_updates,
                })
                .catch((e) => {
                    throw new Error(e);
                });
        });
    } else if (process.env.NODE_ENV === "test") {
        const app = http.createServer(webhookCallback(bot, "http"));
        server = app.listen(Number(process.env.PORT ?? 8443));

        console.log("Started in test mode");
    } else {
        // await bot.api.deleteWebhook({ drop_pending_updates: true }).catch((e) => {});
        runner = run(bot, { runner: { fetch: { allowed_updates } } });
        // startStatsCollecting();
        console.log("Bot is started.");
    }

    return 1;
}

process.on("SIGINT", async () => await shutdown());
process.on("SIGTERM", async () => await shutdown());

let shutdownCounter = 0;

async function shutdown() {
    if (shutdownCounter) return;
    shutdownCounter++;

    console.log("Shutting down.");
    await bot.api.deleteWebhook().then(() => {
        console.log("Webhook removed");
    });

    await runner?.stop();

    await bot.stop().then(() => {
        console.log("- Bot stopped.");
    });

    if ("close" in server) {
        server.close(() => {
            console.log("- Server closed.");
        });
    }

    await prisma.$disconnect().then(() => {
        console.log("- Prisma disconnected.");
    });

    console.log("Done.");
    process.exit();
}

main();

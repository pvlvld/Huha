import { bot } from "./bot";
import { GrammyError, webhookCallback, HttpError } from "grammy";
import * as http from "http";
import prisma from "./db/prisma";
import process from "node:process";
import { getPublicIP } from "./utils/getPublicIP";
import { startStatsCollecting } from "./utils/statsCollector";
import { run } from "@grammyjs/runner";
import { markColdStart } from "./utils/perfMetrics";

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
    // await bot.api.deleteWebhook({ drop_pending_updates: true }).catch((e) => {});
    runner = run(bot, { runner: { fetch: { allowed_updates } } });
    markColdStart("polling started");
    // startStatsCollecting();
    console.log("Bot is started.");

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

// IGNORE... that's i'm being lazy and don't want to write a script for this

// bot.api.editMessageReplyMarkup(-1001000000513, 34, {
//     reply_markup: {
//         inline_keyboard: [
//             [
//                 {
//                     text: "Взяти участь!",
//                     url: "https://t.me/+9DDND0o-eW4yNmIy",
//                 },
//             ],
//         ],
//     },
// });
// bot.api.editMessageReplyMarkup(-1001000000513, 28, {
//     reply_markup: {
//         inline_keyboard: [
//             [
//                 {
//                     text: "беру участь",
//                     callback_data: "join_28",
//                 },
//             ],208.67.222.222
//         ],
//     },
// });

// bot.api.sendMediaGroup(-1001000000514, [
//     {

//     }
// ])

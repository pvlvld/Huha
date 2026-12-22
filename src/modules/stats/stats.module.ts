import { Composer } from "grammy";
import { bangCommands } from "../../core/commands";
import type { MyContext } from "../../core/context";
import { isOwner } from "../../core/permissions";
import MessageStats from "./message-stats";
import { replyWithStats } from "./stats.handlers";

export function createStatsModule() {
    const counter = new Composer<MyContext>();
    counter.use((ctx, next) => {
        if (ctx.txt !== undefined || ctx.msg?.animation || ctx.msg?.document) {
            MessageStats.countMessage();
        }
        return next();
    });

    const commands = new Composer<MyContext>();
    commands.use(bangCommands(isOwner, { updates: replyWithStats }));

    return { counter, commands };
}

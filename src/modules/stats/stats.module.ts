import { Composer } from "grammy";
import { bangCommands } from "../../core/commands";
import type { MyContext } from "../../core/context";
import { isOwner } from "../../core/permissions";
import { getUpdatesStats } from "./getUpdatesStats";
import { updateCounter } from "./messageCounter";

export function createStatsModule() {
    const counter = new Composer<MyContext>();
    counter.use(updateCounter);

    const commands = new Composer<MyContext>();
    commands.use(bangCommands(isOwner, { updates: (ctx) => getUpdatesStats(ctx) }));

    return { counter, commands };
}

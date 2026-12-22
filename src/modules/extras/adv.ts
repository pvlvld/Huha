import type { Filter } from "grammy";
import type { MyContext } from "../../core/context";
import config from "../../config";
import { logger } from "../../core/logger";

/** The advertisement set with !hadv. No message shows it at the moment. */
export let advText: string | undefined;

async function adv_set_command(ctx: Filter<MyContext, ":text" | ":caption">) {
    if (ctx.from?.id !== config.DADDY) return;
    advText = ctx.txt!.split(" ").slice(1).join(" ");
    ctx.reply("☑️").catch((e) => logger.error(e));
}

export { adv_set_command };

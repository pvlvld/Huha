import type { MyContext } from "../../core/context";
import { logger } from "../../core/logger";
import MessageStats from "./message-stats";

/** For the bot's owner only: the module registers it behind that check. */
export async function replyWithStats(ctx: MyContext) {
    ctx.deleteMessage().catch(() => {});

    const messages = MessageStats.get_msg();
    const hours = MessageStats.seconds_since_midnight() / 60 / 60;
    ctx.reply(
        `${messages} messages in ${hours.toFixed(2)}h\navg ${(messages / hours).toFixed(2)} per hour\n${MessageStats.get_del_msg()} deleted`,
    ).catch(() => logger.info("cant send stats"));
}

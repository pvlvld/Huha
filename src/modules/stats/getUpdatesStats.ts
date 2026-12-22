import { logger } from "../../core/logger";
import config from "../../config";
import { MyContext } from "../../core/context";
import MessageStats from "./messageStats";

export async function getUpdatesStats(ctx: MyContext) {
    if (ctx.from?.id !== config.DADDY) return;

    ctx.deleteMessage().catch(() => {});

    ctx.reply(
        `${MessageStats.get_msg()} messages in ${(
            MessageStats.seconds_since_midnight() /
            60 /
            60
        ).toFixed(2)}h\navg ${(
            MessageStats.get_msg() /
            (MessageStats.seconds_since_midnight() / 60 / 60)
        ).toFixed(2)} per hour\n${MessageStats.get_del_msg()} deleted`,
    ).catch((e) => logger.info("cant send stats"));
}

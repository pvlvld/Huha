import { DADDY } from "../consts/const";
import { MyContext } from "../types/context";
import MessageStats from "../utils/messageStats";

export async function getUpdatesStats(ctx: MyContext) {
    if (ctx.from?.id !== DADDY) return;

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
    ).catch((e) => console.log("cant send stats"));
}

import type { MyContext } from "../../core/context";
import config from "../../config";
import { parseCmdArgs } from "../../core/parseCmdArgs";

export async function leave(ctx: MyContext) {
    if (ctx.from?.id !== config.DADDY) return;
    if (!ctx.msg?.text) return;

    const args = parseCmdArgs(ctx.msg.text);
    if (args.length < 1 || isNaN(parseInt(args[0]))) return;

    if (args[1] !== "q") {
        await ctx.api
            .sendPhoto(
                args[0],
                "AgACAgIAAxkBAAIEM2TNvLEnY0ug9kSzWkfdblyBJ8qSAAJcyzEbcdVxSjL1AkiIh9rXAQADAgADeAADLwQ",
                {
                    caption: "В чаті занадто низький рівень русофобії",
                },
            )
            .catch(() => {});
    }
    ctx.api.leaveChat(args[0]).catch((err) => {});
}

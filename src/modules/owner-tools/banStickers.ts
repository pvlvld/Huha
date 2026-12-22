import config from "../../config";
import { parseCmdArgs } from "../../core/parseCmdArgs";
import { RU_STICKERS } from "../moderation/restricted.stickers";
import type { CommandContext, HearsContext } from "grammy";
import type { MyContext } from "../../core/context";

export function banStickers(ctx: HearsContext<MyContext> | CommandContext<MyContext>) {
    if (ctx.from?.id !== config.DADDY) return;
    const args = parseCmdArgs(ctx.txt!);
    if (!args.length) return;

    RU_STICKERS.push(args[0].slice(args[0].lastIndexOf("/") + 1).toLocaleLowerCase());

    ctx.reply(`😉🤙🏻💅🏻💅🏻💅🏻`);
}

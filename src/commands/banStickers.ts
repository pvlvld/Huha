import { DADDY } from "../consts/const";
import { parseCmdArgs } from "../helpers/parseCmdArgs";
import { RU_STICKERS } from "../consts/restricted.stickers";
import type { CommandContext, HearsContext } from "grammy";
import type { MyContext } from "../types/context";

export function banStickers(ctx: HearsContext<MyContext> | CommandContext<MyContext>) {
    if (ctx.from?.id !== DADDY) return;
    const args = parseCmdArgs(ctx.msg.text ?? ctx.msg.caption);
    if (!args.length) return;

    RU_STICKERS.push(args[0].slice(args[0].lastIndexOf("/") + 1).toLocaleLowerCase());

    ctx.reply(`😉🤙🏻💅🏻💅🏻💅🏻`);
}

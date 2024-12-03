import { Filter } from "grammy";
import { MyContext } from "../types/context";
import { DADDY } from "../consts/const";
import cfg from "../cfg";

async function adv_set_command(ctx: Filter<MyContext, ":text" | ":caption">) {
    if (ctx.from?.id !== DADDY) return;
    const text = (ctx.msg.text ?? ctx.msg.caption).split(" ").slice(1).join(" ");
    if (!text) cfg.ADV_TEXT.set(undefined!);
    cfg.ADV_TEXT.set(text);
    ctx.reply("☑️").catch((e) => console.error(e));
}

export { adv_set_command };
